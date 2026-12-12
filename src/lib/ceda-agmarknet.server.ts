import { canonicalCommodityName, type NormalizedOfficialPrice } from "@/lib/krama-importer";
import { canonicalDistrict, matchKarnatakaMarket } from "@/lib/karnataka-markets";
import { normalizeOfficialPriceByUnit, parseAgmarknetDate } from "@/lib/pricing";

export const CEDA_API_BASE = "https://api.ceda.ashoka.edu.in/v1";
export const CEDA_DOCS_URL = "https://api.ceda.ashoka.edu.in/documentation/";
export const CEDA_DATASET_ID = "ceda-agmarknet-v1";
export const CEDA_SOURCE_NAME = "CEDA AGMARKNET · Ashoka University";

export type CedaCommodity = { id: number; name: string };
export type CedaDistrict = { district_id: number; district_name: string };
export type CedaState = { state_id: number; state_name: string; districts: CedaDistrict[] };
export type CedaMarket = {
  census_state_id: number;
  census_district_id: number;
  market_id: number;
  market_name: string;
};
export type CedaPriceRow = {
  date: string;
  commodity_id: number;
  census_state_id: number;
  census_district_id: number;
  market_id: number;
  min_price?: number | null;
  max_price?: number | null;
  modal_price?: number | null;
};

export type CedaSyncDiagnostics = {
  id: string;
  name: string;
  role: "secondary";
  status: "success" | "missing_key" | "error";
  httpStatus: number | null;
  recordsFetched: number;
  recordsNormalized: number;
  latestArrivalDate: string | null;
  message: string;
};

function extractEnvValue(content: string, key: string): string | undefined {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    if (line.slice(0, eq).trim() !== key) continue;
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (val) return val;
  }
  return undefined;
}

async function resolveCedaApiKey(): Promise<string | undefined> {
  const fromProcess = typeof process !== "undefined" ? process.env["CEDA_API_KEY"]?.trim() : undefined;
  if (fromProcess) return fromProcess;

  if (import.meta.env.DEV && typeof process !== "undefined" && process.env["NODE_ENV"] !== "production") {
    try {
      const { readFile } = await import("node:fs/promises");
      const { resolve } = await import("node:path");
      for (const filename of [".env.local", ".env"]) {
        try {
          const content = await readFile(resolve(process.cwd(), filename), "utf8");
          const val = extractEnvValue(content, "CEDA_API_KEY");
          if (val) return val;
        } catch {
          // ignore missing env file
        }
      }
    } catch {
      // non-Node runtime
    }
  }
  return undefined;
}

const TARGET_CEDA_COMMODITIES = [
  "Coconut",
  "Ragi",
  "Arecanut",
  "Banana",
  "Copra",
  "Tomato",
  "Onion",
  "Potato",
  "Groundnut",
  "Paddy",
  "Maize",
];

/**
 * Normalize raw CEDA `/agmarknet/prices` records into KrishiSetu ₹/kg records
 * while preserving full CEDA provenance and multi-date reporting history.
 */
export function normalizeCedaPriceRecords(input: {
  rows: CedaPriceRow[];
  commodityName: string;
  districtName: string;
  marketNameById: Map<number, string>;
  fetchedAt?: string;
}): {
  normalized: NormalizedOfficialPrice[];
  unmatchedMarkets: string[];
  latestArrivalDate: string | null;
} {
  const fetchedAt = input.fetchedAt ?? new Date().toISOString();
  const dedup = new Map<string, NormalizedOfficialPrice>();
  const unmatched = new Set<string>();
  let latestDate: string | null = null;

  for (const row of input.rows) {
    const marketNameRaw = input.marketNameById.get(row.market_id) ?? "";
    const priceDate = parseAgmarknetDate(row.date);
    if (!marketNameRaw || !priceDate) continue;

    const matched = matchKarnatakaMarket(marketNameRaw, input.districtName);
    if (!matched) {
      unmatched.add(`${marketNameRaw} (${input.districtName})`);
      continue;
    }

    const norm = normalizeOfficialPriceByUnit({
      commodity: input.commodityName,
      unit: "Rs/Quintal",
      minPrice: row.min_price ?? null,
      maxPrice: row.max_price ?? null,
      modalPrice: row.modal_price,
    });
    if (!norm.valid) continue;

    const cropName = canonicalCommodityName(input.commodityName);
    const key = `${matched.slug}|${cropName.toLowerCase()}|${priceDate}|${CEDA_DATASET_ID}`;

    dedup.set(key, {
      marketSlug: matched.slug,
      marketName: matched.name,
      state: "Karnataka",
      district: matched.district,
      cropName,
      commodity: input.commodityName,
      variety: "",
      grade: "",
      minPricePerKg: norm.minNormalized,
      maxPricePerKg: norm.maxNormalized,
      modalPricePerKg: norm.modalNormalized,
      unit: norm.normalizedUnit,
      originalUnit: norm.originalUnit,
      originalMinPrice: norm.originalMin,
      originalMaxPrice: norm.originalMax,
      originalModalPrice: norm.originalModal,
      rawModalQuintal: norm.originalModal,
      arrivalsQty: null,
      arrivalsUnit: null,
      reportingType: "official_api",
      priceDate,
      datasetId: CEDA_DATASET_ID,
      sourceUrl: CEDA_DOCS_URL,
      source: CEDA_SOURCE_NAME,
      fetchedAt,
    });

    if (!latestDate || priceDate > latestDate) {
      latestDate = priceDate;
    }
  }

  return {
    normalized: Array.from(dedup.values()),
    unmatchedMarkets: Array.from(unmatched).sort(),
    latestArrivalDate: latestDate,
  };
}

async function cedaFetch(path: string, apiKey: string, init?: RequestInit): Promise<Response> {
  return fetch(`${CEDA_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });
}

/**
 * Fetch multi-date historical AGMARKNET prices from CEDA Ashoka University API v1
 * for Karnataka (prioritising Tumakuru and major districts) across key commodities.
 */
export async function fetchCedaAgmarknetPrices(options?: {
  targetDistricts?: string[];
  lookbackDays?: number;
}): Promise<{
  diagnostics: CedaSyncDiagnostics;
  records: NormalizedOfficialPrice[];
  unmatchedMarkets: string[];
}> {
  const apiKey = await resolveCedaApiKey();
  if (!apiKey) {
    return {
      diagnostics: {
        id: CEDA_DATASET_ID,
        name: CEDA_SOURCE_NAME,
        role: "secondary",
        status: "missing_key",
        httpStatus: 401,
        recordsFetched: 0,
        recordsNormalized: 0,
        latestArrivalDate: null,
        message:
          "Server CEDA_API_KEY is not configured. Register via email OTP at https://api.ceda.ashoka.edu.in/ to enable CEDA AGMARKNET historical backup.",
      },
      records: [],
      unmatchedMarkets: [],
    };
  }

  try {
    const [commRes, geoRes] = await Promise.all([
      cedaFetch("/agmarknet/commodities", apiKey),
      cedaFetch("/agmarknet/geographies", apiKey),
    ]);

    if (commRes.status === 401 || geoRes.status === 401) {
      return {
        diagnostics: {
          id: CEDA_DATASET_ID,
          name: CEDA_SOURCE_NAME,
          role: "secondary",
          status: "error",
          httpStatus: 401,
          recordsFetched: 0,
          recordsNormalized: 0,
          latestArrivalDate: null,
          message: "CEDA API rejected CEDA_API_KEY (401 Unauthorized).",
        },
        records: [],
        unmatchedMarkets: [],
      };
    }

    if (!commRes.ok || !geoRes.ok) {
      return {
        diagnostics: {
          id: CEDA_DATASET_ID,
          name: CEDA_SOURCE_NAME,
          role: "secondary",
          status: "error",
          httpStatus: !commRes.ok ? commRes.status : geoRes.status,
          recordsFetched: 0,
          recordsNormalized: 0,
          latestArrivalDate: null,
          message: `CEDA metadata endpoint failed (${commRes.status}/${geoRes.status}).`,
        },
        records: [],
        unmatchedMarkets: [],
      };
    }

    const commJson = (await commRes.json()) as { commodities?: CedaCommodity[] };
    const geoJson = (await geoRes.json()) as { geographies?: CedaState[] };

    const karnataka = (geoJson.geographies ?? []).find(
      (s) => s.state_name.trim().toLowerCase() === "karnataka",
    );
    if (!karnataka) {
      return {
        diagnostics: {
          id: CEDA_DATASET_ID,
          name: CEDA_SOURCE_NAME,
          role: "secondary",
          status: "error",
          httpStatus: 200,
          recordsFetched: 0,
          recordsNormalized: 0,
          latestArrivalDate: null,
          message: "Karnataka state entry not found in CEDA geographies.",
        },
        records: [],
        unmatchedMarkets: [],
      };
    }

    const desiredDistricts = new Set(
      (
        options?.targetDistricts ?? [
          "Tumakuru",
          "Mandya",
          "Mysuru",
          "Hassan",
          "Bengaluru Urban",
          "Bengaluru Rural",
          "Kolar",
          "Ramanagara",
          "Shivamogga",
          "Davangere",
        ]
      ).map(canonicalDistrict),
    );

    const matchedDistricts = karnataka.districts.filter((d) =>
      desiredDistricts.has(canonicalDistrict(d.district_name)),
    );

    const matchedCommodities = (commJson.commodities ?? []).filter((c) => {
      const canonical = canonicalCommodityName(c.name).toLowerCase();
      return TARGET_CEDA_COMMODITIES.some((t) => t.toLowerCase() === canonical);
    });

    const toDate = new Date().toISOString().slice(0, 10);
    const fromDt = new Date();
    fromDt.setDate(fromDt.getDate() - (options?.lookbackDays ?? 45));
    const fromDate = fromDt.toISOString().slice(0, 10);

    let totalFetched = 0;
    const allRecords: NormalizedOfficialPrice[] = [];
    const allUnmatched = new Set<string>();
    let latestDate: string | null = null;
    const fetchedAt = new Date().toISOString();

    for (const dist of matchedDistricts) {
      for (const comm of matchedCommodities) {
        const mktRes = await cedaFetch("/agmarknet/markets", apiKey, {
          method: "POST",
          body: JSON.stringify({
            commodity_id: comm.id,
            state_id: karnataka.state_id,
            district_id: dist.district_id,
            indicator: "price",
          }),
        });
        if (!mktRes.ok) continue;
        const mktJson = (await mktRes.json()) as { data?: CedaMarket[] };
        const marketsList = mktJson.data ?? [];
        if (marketsList.length === 0) continue;

        const marketNameById = new Map<number, string>(
          marketsList.map((m) => [m.market_id, m.market_name]),
        );

        const priceRes = await cedaFetch("/agmarknet/prices", apiKey, {
          method: "POST",
          body: JSON.stringify({
            commodity_id: comm.id,
            state_id: karnataka.state_id,
            district_id: [dist.district_id],
            market_id: marketsList.map((m) => m.market_id),
            from_date: fromDate,
            to_date: toDate,
          }),
        });
        if (!priceRes.ok) continue;
        const priceJson = (await priceRes.json()) as { data?: CedaPriceRow[] };
        const rows = priceJson.data ?? [];
        totalFetched += rows.length;

        const norm = normalizeCedaPriceRecords({
          rows,
          commodityName: comm.name,
          districtName: dist.district_name,
          marketNameById,
          fetchedAt,
        });
        allRecords.push(...norm.normalized);
        norm.unmatchedMarkets.forEach((u) => allUnmatched.add(u));
        if (norm.latestArrivalDate && (!latestDate || norm.latestArrivalDate > latestDate)) {
          latestDate = norm.latestArrivalDate;
        }
      }
    }

    return {
      diagnostics: {
        id: CEDA_DATASET_ID,
        name: CEDA_SOURCE_NAME,
        role: "secondary",
        status: "success",
        httpStatus: 200,
        recordsFetched: totalFetched,
        recordsNormalized: allRecords.length,
        latestArrivalDate: latestDate,
        message:
          allRecords.length > 0
            ? `Retrieved ${allRecords.length} historical AGMARKNET record(s) via CEDA (${fromDate} to ${toDate}, latest: ${latestDate}).`
            : `Connected to CEDA AGMARKNET API, but 0 Karnataka records matched between ${fromDate} and ${toDate}.`,
      },
      records: allRecords,
      unmatchedMarkets: Array.from(allUnmatched),
    };
  } catch (err) {
    return {
      diagnostics: {
        id: CEDA_DATASET_ID,
        name: CEDA_SOURCE_NAME,
        role: "secondary",
        status: "error",
        httpStatus: null,
        recordsFetched: 0,
        recordsNormalized: 0,
        latestArrivalDate: null,
        message: err instanceof Error ? err.message : "Failed to reach CEDA AGMARKNET API.",
      },
      records: [],
      unmatchedMarkets: [],
    };
  }
}

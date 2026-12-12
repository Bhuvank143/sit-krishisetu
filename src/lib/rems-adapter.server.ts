/**
 * Rashtriya e Market Services (ReMS / Unified Market Platform) Integration Adapter
 *
 * Strictly gated behind authorized credentials (`REMSL_API_TOKEN` + `REMSL_API_BASE_URL`).
 * Never invokes undocumented public endpoints or bypasses login/terms protections.
 * Rejects unsold lots (`sold <= 0`) and zero modal prices, and preserves per-piece Coconut vs per-quintal Ragi/Copra units.
 */

import { canonicalCommodityName, type NormalizedOfficialPrice, type RejectedImportRow } from "@/lib/krama-importer";
import { matchKarnatakaMarket } from "@/lib/karnataka-markets";
import { normalizeOfficialPriceByUnit, parseAgmarknetDate } from "@/lib/pricing";

export const REMS_PORTAL_URL = "https://ka54.remsl.in/UMPeMandi/";
export const REMS_DATASET_ID = "rems-ump-authorized-feed";
export const REMS_SOURCE_NAME = "ReMS UMP · Rashtriya e Market Services";

export type RawRemsTickerRecord = {
  marketCode?: string;
  marketName: string;
  district?: string;
  commodity: string;
  variety?: string;
  uom: string;
  totalArrival?: number | string | null;
  sold?: number | string | null;
  minPrice?: number | string | null;
  maxPrice?: number | string | null;
  modelPrice: number | string | null;
  date: string;
};

export type RemsSyncDiagnostics = {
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

export function normalizeRemsTickerRecords(
  rows: RawRemsTickerRecord[],
  fetchedAt = new Date().toISOString(),
): {
  normalized: NormalizedOfficialPrice[];
  rejected: RejectedImportRow[];
  unmatchedMarkets: string[];
  latestArrivalDate: string | null;
} {
  const dedup = new Map<string, NormalizedOfficialPrice>();
  const rejected: RejectedImportRow[] = [];
  const unmatched = new Set<string>();
  let latestDate: string | null = null;

  rows.forEach((row, idx) => {
    const marketNameRaw = (row.marketName ?? "").trim();
    const districtRaw = (row.district ?? "").trim();
    const commodityRaw = (row.commodity ?? "").trim();
    const dateIso = parseAgmarknetDate(row.date);

    if (!marketNameRaw || !commodityRaw || !dateIso) {
      rejected.push({
        rowNumber: idx + 1,
        rawMarket: marketNameRaw,
        rawCommodity: commodityRaw,
        rawDate: row.date ?? "",
        rawModal: String(row.modelPrice ?? ""),
        rawUnit: row.uom ?? "",
        reason: "Missing ReMS market, commodity, or valid date",
      });
      return;
    }

    const matched = matchKarnatakaMarket(marketNameRaw, districtRaw);
    if (!matched) {
      unmatched.add(`${marketNameRaw} (${districtRaw || "Karnataka"})`);
      rejected.push({
        rowNumber: idx + 1,
        rawMarket: marketNameRaw,
        rawCommodity: commodityRaw,
        rawDate: dateIso,
        rawModal: String(row.modelPrice ?? ""),
        rawUnit: row.uom ?? "",
        reason: `ReMS market "${marketNameRaw}" not matched in catalogue`,
      });
      return;
    }

    const norm = normalizeOfficialPriceByUnit({
      commodity: commodityRaw,
      unit: row.uom,
      minPrice: row.minPrice ?? null,
      maxPrice: row.maxPrice ?? null,
      modalPrice: row.modelPrice,
      soldQty: row.sold ?? null,
    });

    if (!norm.valid) {
      rejected.push({
        rowNumber: idx + 1,
        rawMarket: marketNameRaw,
        rawCommodity: commodityRaw,
        rawDate: dateIso,
        rawModal: String(row.modelPrice ?? ""),
        rawUnit: row.uom ?? "",
        reason: norm.reason,
      });
      return;
    }

    const cropName = canonicalCommodityName(commodityRaw);
    const variety = (row.variety ?? "").trim();
    const key = `${matched.slug}|${cropName.toLowerCase()}|${variety.toLowerCase()}|${dateIso}|${REMS_DATASET_ID}`;
    const arrNum =
      row.totalArrival !== undefined && row.totalArrival !== null
        ? Number(String(row.totalArrival).replace(/,/g, ""))
        : null;

    dedup.set(key, {
      marketSlug: matched.slug,
      marketName: matched.name,
      state: "Karnataka",
      district: matched.district,
      cropName,
      commodity: commodityRaw,
      variety,
      grade: "",
      minPricePerKg: norm.minNormalized,
      maxPricePerKg: norm.maxNormalized,
      modalPricePerKg: norm.modalNormalized,
      unit: norm.normalizedUnit,
      originalUnit: norm.originalUnit,
      originalMinPrice: norm.originalMin,
      originalMaxPrice: norm.originalMax,
      originalModalPrice: norm.originalModal,
      rawModalQuintal: norm.divisor === 100 ? norm.originalModal : null,
      arrivalsQty: arrNum !== null && Number.isFinite(arrNum) && arrNum >= 0 ? arrNum : null,
      arrivalsUnit: row.uom || null,
      reportingType: "authorized_feed",
      priceDate: dateIso,
      datasetId: REMS_DATASET_ID,
      sourceUrl: REMS_PORTAL_URL,
      source: REMS_SOURCE_NAME,
      fetchedAt,
    });

    if (!latestDate || dateIso > latestDate) {
      latestDate = dateIso;
    }
  });

  return {
    normalized: Array.from(dedup.values()),
    rejected,
    unmatchedMarkets: Array.from(unmatched).sort(),
    latestArrivalDate: latestDate,
  };
}

/**
 * Fetch ReMS market arrivals/prices ONLY when explicit authorized feed credentials
 * (`REMSL_API_TOKEN` & `REMSL_API_BASE_URL`) are provisioned on the server.
 */
export async function fetchAuthorizedRemsFeed(): Promise<{
  diagnostics: RemsSyncDiagnostics;
  records: NormalizedOfficialPrice[];
  unmatchedMarkets: string[];
}> {
  const token = typeof process !== "undefined" ? process.env["REMSL_API_TOKEN"]?.trim() : undefined;
  const baseUrl = typeof process !== "undefined" ? process.env["REMSL_API_BASE_URL"]?.trim() : undefined;

  if (!token || !baseUrl) {
    return {
      diagnostics: {
        id: REMS_DATASET_ID,
        name: REMS_SOURCE_NAME,
        role: "secondary",
        status: "missing_key",
        httpStatus: null,
        recordsFetched: 0,
        recordsNormalized: 0,
        latestArrivalDate: null,
        message:
          "Authorized ReMS feed disabled: requires official API credentials from Rashtriya e Market Services (contact@remsl.in).",
      },
      records: [],
      unmatchedMarkets: [],
    };
  }

  try {
    const res = await fetch(baseUrl, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      return {
        diagnostics: {
          id: REMS_DATASET_ID,
          name: REMS_SOURCE_NAME,
          role: "secondary",
          status: "error",
          httpStatus: res.status,
          recordsFetched: 0,
          recordsNormalized: 0,
          latestArrivalDate: null,
          message: `Authorized ReMS feed HTTP ${res.status}`,
        },
        records: [],
        unmatchedMarkets: [],
      };
    }

    const payload = (await res.json()) as { records?: RawRemsTickerRecord[] } | RawRemsTickerRecord[];
    const rows = Array.isArray(payload) ? payload : payload.records ?? [];
    const norm = normalizeRemsTickerRecords(rows);
    return {
      diagnostics: {
        id: REMS_DATASET_ID,
        name: REMS_SOURCE_NAME,
        role: "secondary",
        status: "success",
        httpStatus: res.status,
        recordsFetched: rows.length,
        recordsNormalized: norm.normalized.length,
        latestArrivalDate: norm.latestArrivalDate,
        message: `Fetched ${norm.normalized.length} valid authorized ReMS record(s) (${norm.rejected.length} unsold/invalid rejected).`,
      },
      records: norm.normalized,
      unmatchedMarkets: norm.unmatchedMarkets,
    };
  } catch (err) {
    return {
      diagnostics: {
        id: REMS_DATASET_ID,
        name: REMS_SOURCE_NAME,
        role: "secondary",
        status: "error",
        httpStatus: null,
        recordsFetched: 0,
        recordsNormalized: 0,
        latestArrivalDate: null,
        message: err instanceof Error ? err.message : "Authorized ReMS request failed.",
      },
      records: [],
      unmatchedMarkets: [],
    };
  }
}

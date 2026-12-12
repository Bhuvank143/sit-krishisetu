import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { fetchCedaAgmarknetPrices } from "@/lib/ceda-agmarknet.server";
import { canonicalDistrict, matchKarnatakaMarket } from "@/lib/karnataka-markets";
import {
  canonicalCommodityName,
  type NormalizedOfficialPrice,
} from "@/lib/krama-importer";
import {
  normalizeOfficialPriceByUnit,
  OFFICIAL_OGD_ATTRIBUTION,
  OFFICIAL_OGD_RESOURCE_ID,
  OFFICIAL_OGD_SOURCE_URL,
  parseAgmarknetDate,
} from "@/lib/pricing";
import { fetchAuthorizedRemsFeed } from "@/lib/rems-adapter.server";

export type { NormalizedOfficialPrice };
export type NormalizedAgmarknetPrice = NormalizedOfficialPrice;
export { canonicalCommodityName };

export const OGD_VARIETY_WISE_RESOURCE_ID = "35985678-0d79-46b4-9ed6-6f13308a1d24";
export const OGD_VARIETY_WISE_SOURCE_URL =
  "https://data.gov.in/resource/variety-wise-daily-market-prices-data-commodity";

const OGD_API_HOST = "https://api.data.gov.in/resource";
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours daily cache
const PAGE_LIMIT = 500;
const MAX_PAGES = 10;

export type OgdRawRecord = {
  state?: string;
  State?: string;
  district?: string;
  District?: string;
  market?: string;
  Market?: string;
  commodity?: string;
  Commodity?: string;
  variety?: string;
  Variety?: string;
  grade?: string;
  Grade?: string;
  arrival_date?: string;
  Arrival_Date?: string;
  min_price?: string | number;
  Min_Price?: string | number;
  max_price?: string | number;
  Max_Price?: string | number;
  modal_price?: string | number;
  Modal_Price?: string | number;
};

export type SourceSyncDiagnostic = {
  id: string;
  name: string;
  role: "primary" | "secondary";
  status: "success" | "missing_key" | "error";
  httpStatus: number | null;
  recordsFetched: number;
  recordsNormalized: number;
  latestArrivalDate: string | null;
  message: string;
};

export type AgmarknetSyncSummary = {
  status: "success" | "partial" | "skipped_cached" | "missing_key" | "error";
  recordsFetched: number;
  recordsNormalized: number;
  recordsUpserted: number;
  unmatchedMarkets: string[];
  latestArrivalDate: string | null;
  lastSyncedAt: string;
  datasetId: string;
  sourceUrl: string;
  attribution: string;
  message: string;
  records: NormalizedOfficialPrice[];
  sources: SourceSyncDiagnostic[];
  conflictsCount: number;
};

type CachedSyncState = {
  expiresAt: number;
  summary: AgmarknetSyncSummary;
};

let memoryCache: CachedSyncState | null = null;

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

async function resolveServerEnv(key: string): Promise<string | undefined> {
  const fromProcess = typeof process !== "undefined" ? process.env[key]?.trim() : undefined;
  if (fromProcess) return fromProcess;

  if (import.meta.env.DEV && typeof process !== "undefined" && process.env["NODE_ENV"] !== "production") {
    try {
      const { readFile } = await import("node:fs/promises");
      const { resolve } = await import("node:path");
      for (const filename of [".env.local", ".env"]) {
        try {
          const content = await readFile(resolve(process.cwd(), filename), "utf8");
          const val = extractEnvValue(content, key);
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

/**
 * Normalize and deduplicate raw AGMARKNET OGD records into normalized unit-aware entries
 * matched to verified individual Karnataka markets.
 */
export function normalizeAgmarknetRecords(
  records: OgdRawRecord[],
  sourceMeta?: { datasetId?: string; sourceUrl?: string; source?: string; fetchedAt?: string },
): {
  normalized: NormalizedOfficialPrice[];
  unmatchedMarkets: string[];
  latestArrivalDate: string | null;
} {
  const datasetId = sourceMeta?.datasetId ?? OFFICIAL_OGD_RESOURCE_ID;
  const sourceUrl = sourceMeta?.sourceUrl ?? OFFICIAL_OGD_SOURCE_URL;
  const source = sourceMeta?.source ?? "AGMARKNET · data.gov.in";
  const fetchedAt = sourceMeta?.fetchedAt ?? new Date().toISOString();

  const dedup = new Map<string, NormalizedOfficialPrice>();
  const unmatched = new Set<string>();
  let latestDate: string | null = null;

  for (const rec of records) {
    const state = (rec.state ?? rec.State ?? "").trim();
    if (state && state.toLowerCase() !== "karnataka") continue;

    const marketRaw = (rec.market ?? rec.Market ?? "").trim();
    const districtRaw = (rec.district ?? rec.District ?? "").trim();
    const commodityRaw = (rec.commodity ?? rec.Commodity ?? "").trim();
    const varietyRaw = (rec.variety ?? rec.Variety ?? "").trim();
    const gradeRaw = (rec.grade ?? rec.Grade ?? "").trim();
    const arrivalIso = parseAgmarknetDate(rec.arrival_date ?? rec.Arrival_Date);
    const rawModalVal = rec.modal_price ?? rec.Modal_Price;

    if (!marketRaw || !commodityRaw || !arrivalIso) continue;

    const matched = matchKarnatakaMarket(marketRaw, districtRaw);
    if (!matched) {
      unmatched.add(`${marketRaw} (${districtRaw || "Karnataka"})`);
      continue;
    }

    const norm = normalizeOfficialPriceByUnit({
      commodity: commodityRaw,
      unit: "Rs/Quintal",
      minPrice: rec.min_price ?? rec.Min_Price ?? null,
      maxPrice: rec.max_price ?? rec.Max_Price ?? null,
      modalPrice: rawModalVal,
    });
    if (!norm.valid) continue;

    const cropName = canonicalCommodityName(commodityRaw);
    const key = `${matched.slug}|${cropName.toLowerCase()}|${varietyRaw.toLowerCase()}|${gradeRaw.toLowerCase()}|${arrivalIso}|${datasetId}`;

    dedup.set(key, {
      marketSlug: matched.slug,
      marketName: matched.name,
      state: "Karnataka",
      district: matched.district || canonicalDistrict(districtRaw),
      cropName,
      commodity: commodityRaw,
      variety: varietyRaw,
      grade: gradeRaw,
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
      priceDate: arrivalIso,
      datasetId,
      sourceUrl,
      source,
      fetchedAt,
    });

    if (!latestDate || arrivalIso > latestDate) {
      latestDate = arrivalIso;
    }
  }

  return {
    normalized: Array.from(dedup.values()),
    unmatchedMarkets: Array.from(unmatched).sort(),
    latestArrivalDate: latestDate,
  };
}

async function fetchWithRetry(url: string, attempts = 3): Promise<Response> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      if (res.status === 429 || res.status >= 500) {
        const delayMs = 400 * 2 ** i;
        await new Promise((r) => setTimeout(r, delayMs));
        lastError = new Error(`OGD API HTTP ${res.status}`);
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      const delayMs = 400 * 2 ** i;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Failed to reach data.gov.in API");
}

async function fetchOgdResource(config: {
  resourceId: string;
  sourceUrl: string;
  sourceName: string;
  apiKey: string | undefined;
  district?: string | undefined;
  commodity?: string | undefined;
  stateField: "state" | "State";
  districtField: "district" | "District";
  commodityField: "commodity" | "Commodity";
}): Promise<{
  diagnostic: SourceSyncDiagnostic;
  records: NormalizedAgmarknetPrice[];
  unmatchedMarkets: string[];
}> {
  if (!config.apiKey) {
    return {
      diagnostic: {
        id: config.resourceId,
        name: config.sourceName,
        role: "primary",
        status: "missing_key",
        httpStatus: 400,
        recordsFetched: 0,
        recordsNormalized: 0,
        latestArrivalDate: null,
        message:
          "Server DATA_GOV_API_KEY is not configured (data.gov.in returns HTTP 400 Authorization field missing).",
      },
      records: [],
      unmatchedMarkets: [],
    };
  }

  const rawRecords: OgdRawRecord[] = [];
  let lastStatus = 200;

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const params = new URLSearchParams({
        "api-key": config.apiKey,
        format: "json",
        limit: String(PAGE_LIMIT),
        offset: String(page * PAGE_LIMIT),
      });
      params.set(`filters[${config.stateField}]`, "Karnataka");
      if (config.district?.trim()) {
        params.set(`filters[${config.districtField}]`, config.district.trim());
      }
      if (config.commodity?.trim()) {
        params.set(`filters[${config.commodityField}]`, config.commodity.trim());
      }

      const res = await fetchWithRetry(`${OGD_API_HOST}/${config.resourceId}?${params.toString()}`);
      lastStatus = res.status;
      if (!res.ok) {
        return {
          diagnostic: {
            id: config.resourceId,
            name: config.sourceName,
            role: "primary",
            status: "error",
            httpStatus: res.status,
            recordsFetched: rawRecords.length,
            recordsNormalized: 0,
            latestArrivalDate: null,
            message:
              res.status === 404
                ? `data.gov.in resource ${config.resourceId} returned 404 (API not enabled or resource unavailable).`
                : `data.gov.in resource ${config.resourceId} returned HTTP ${res.status}.`,
          },
          records: [],
          unmatchedMarkets: [],
        };
      }

      const json = (await res.json()) as { records?: OgdRawRecord[] };
      const batch = Array.isArray(json.records) ? json.records : [];
      rawRecords.push(...batch);
      if (batch.length < PAGE_LIMIT) break;
    }

    const fetchedAt = new Date().toISOString();
    const norm = normalizeAgmarknetRecords(rawRecords, {
      datasetId: config.resourceId,
      sourceUrl: config.sourceUrl,
      source: config.sourceName,
      fetchedAt,
    });

    return {
      diagnostic: {
        id: config.resourceId,
        name: config.sourceName,
        role: "primary",
        status: "success",
        httpStatus: lastStatus,
        recordsFetched: rawRecords.length,
        recordsNormalized: norm.normalized.length,
        latestArrivalDate: norm.latestArrivalDate,
        message:
          norm.normalized.length > 0
            ? `Retrieved ${norm.normalized.length} record(s) (latest arrival: ${norm.latestArrivalDate}).`
            : "Connected, but 0 matching Karnataka records returned.",
      },
      records: norm.normalized,
      unmatchedMarkets: norm.unmatchedMarkets,
    };
  } catch (err) {
    return {
      diagnostic: {
        id: config.resourceId,
        name: config.sourceName,
        role: "primary",
        status: "error",
        httpStatus: null,
        recordsFetched: rawRecords.length,
        recordsNormalized: 0,
        latestArrivalDate: null,
        message: err instanceof Error ? err.message : "Network error contacting data.gov.in",
      },
      records: [],
      unmatchedMarkets: [],
    };
  }
}

/**
 * Count how many `(marketSlug, cropName, priceDate)` pairs have conflicting modal prices
 * (> ₹0.50/kg difference) across multiple publishers without silently merging them.
 */
export function countSourceConflicts(records: NormalizedAgmarknetPrice[]): number {
  const grouped = new Map<string, NormalizedAgmarknetPrice[]>();
  for (const r of records) {
    const key = `${r.marketSlug}|${r.cropName.toLowerCase()}|${r.priceDate}`;
    const list = grouped.get(key) ?? [];
    list.push(r);
    grouped.set(key, list);
  }
  let conflicts = 0;
  for (const list of grouped.values()) {
    if (list.length < 2) continue;
    const vals = list.map((x) => x.modalPricePerKg);
    const spread = Math.max(...vals) - Math.min(...vals);
    if (spread > 0.5) conflicts++;
  }
  return conflicts;
}

/**
 * Persist normalized historical official records to Supabase without overwriting older reporting dates
 * or distinct publisher sources.
 */
export async function persistNormalizedPrices(
  records: NormalizedAgmarknetPrice[],
  meta: { datasetId: string; sourceUrl: string; fetchedCount: number; unmatchedMarkets: string[]; latestArrivalDate: string | null },
): Promise<number> {
  const supabaseUrl = (await resolveServerEnv("SUPABASE_URL")) || (await resolveServerEnv("VITE_SUPABASE_URL"));
  const serviceRoleKey = await resolveServerEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey || records.length === 0) return 0;

  const admin = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: dbMarkets } = await admin
    .from("markets")
    .select("id, slug")
    .eq("is_demo", false);

  const marketIdBySlug = new Map<string, string>();
  for (const m of dbMarkets ?? []) {
    if (m.slug) marketIdBySlug.set(m.slug, m.id);
  }

  const nowIso = new Date().toISOString();
  const upsertRows: Array<Record<string, unknown>> = [];
  for (const row of records) {
    const marketId = marketIdBySlug.get(row.marketSlug);
    if (!marketId) continue;
    upsertRows.push({
      market_id: marketId,
      crop_name: row.cropName,
      commodity: row.commodity,
      variety: row.variety,
      grade: row.grade,
      state: row.state,
      district: row.district,
      market_name: row.marketName,
      modal_price_per_kg: row.modalPricePerKg,
      min_price_per_kg: row.minPricePerKg,
      max_price_per_kg: row.maxPricePerKg,
      unit: row.unit,
      original_unit: row.originalUnit,
      original_min_price: row.originalMinPrice,
      original_max_price: row.originalMaxPrice,
      original_modal_price: row.originalModalPrice,
      raw_modal_quintal: row.rawModalQuintal ?? null,
      arrivals_qty: row.arrivalsQty ?? null,
      arrivals_unit: row.arrivalsUnit ?? null,
      reporting_type: row.reportingType,
      price_date: row.priceDate,
      source: row.source,
      dataset_id: row.datasetId,
      source_url: row.sourceUrl,
      last_updated_at: row.fetchedAt ?? nowIso,
    });
  }

  let recordsUpserted = 0;
  for (let i = 0; i < upsertRows.length; i += 200) {
    const chunk = upsertRows.slice(i, i + 200);
    const { data: upsertedCount, error } = await admin.rpc("upsert_official_market_prices", {
      _rows: chunk as unknown as Database["public"]["Functions"]["upsert_official_market_prices"]["Args"]["_rows"],
    });
    if (!error && typeof upsertedCount === "number") {
      recordsUpserted += upsertedCount;
    }
  }

  await admin.from("market_price_sync_logs").insert({
    dataset_id: meta.datasetId,
    source_url: meta.sourceUrl,
    status: meta.unmatchedMarkets.length > 0 && recordsUpserted === 0 ? "partial" : "success",
    records_fetched: meta.fetchedCount,
    records_upserted: recordsUpserted,
    unmatched_markets: meta.unmatchedMarkets.slice(0, 50),
    latest_arrival_date: meta.latestArrivalDate,
    synced_at: nowIso,
  });

  return recordsUpserted;
}

export async function recordAdminImportLog(entry: {
  importedBy?: string | null;
  source: string;
  datasetId: string;
  filename?: string | null;
  reportingType: string;
  recordsTotal: number;
  recordsValid: number;
  recordsRejected: number;
  rejectedReasons: Array<{ rowNumber: number; reason: string; rawMarket: string; rawCommodity: string }>;
  latestReportingDate: string | null;
}) {
  const supabaseUrl = (await resolveServerEnv("SUPABASE_URL")) || (await resolveServerEnv("VITE_SUPABASE_URL"));
  const serviceRoleKey = await resolveServerEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return;

  const admin = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  await admin.from("market_price_import_logs").insert({
    imported_by: entry.importedBy ?? null,
    source: entry.source,
    dataset_id: entry.datasetId,
    filename: entry.filename ?? null,
    reporting_type: entry.reportingType,
    records_total: entry.recordsTotal,
    records_valid: entry.recordsValid,
    records_rejected: entry.recordsRejected,
    rejected_reasons: entry.rejectedReasons.slice(0, 100),
    latest_reporting_date: entry.latestReportingDate,
  });
}

/**
 * Multi-source historical market price pipeline:
 * 1. Primary A: data.gov.in Current Daily Mandi Price (`9ef84268-d588-465a-a308-a864a43d0070`)
 * 2. Primary B: data.gov.in Variety-wise Daily Market Prices (`35985678-0d79-46b4-9ed6-6f13308a1d24`)
 * 3. Secondary: CEDA Ashoka University AGMARKNET API v1 (`https://api.ceda.ashoka.edu.in/v1`)
 */
export async function syncOfficialAgmarknetPrices(options?: {
  force?: boolean | undefined;
  district?: string | undefined;
  commodity?: string | undefined;
}): Promise<AgmarknetSyncSummary> {
  const nowIso = new Date().toISOString();
  const force = Boolean(options?.force);

  if (!force && memoryCache && Date.now() < memoryCache.expiresAt && !options?.district && !options?.commodity) {
    return {
      ...memoryCache.summary,
      status: "skipped_cached",
      message: `Using cached multi-source official prices (last checked ${new Date(memoryCache.summary.lastSyncedAt).toLocaleString("en-IN")}).`,
    };
  }

  const dataGovKey = await resolveServerEnv("DATA_GOV_API_KEY");

  const [ogdCurrent, ogdVariety, ceda, rems] = await Promise.all([
    fetchOgdResource({
      resourceId: OFFICIAL_OGD_RESOURCE_ID,
      sourceUrl: OFFICIAL_OGD_SOURCE_URL,
      sourceName: "AGMARKNET · data.gov.in (Current Daily)",
      apiKey: dataGovKey,
      district: options?.district,
      commodity: options?.commodity,
      stateField: "state",
      districtField: "district",
      commodityField: "commodity",
    }),
    fetchOgdResource({
      resourceId: OGD_VARIETY_WISE_RESOURCE_ID,
      sourceUrl: OGD_VARIETY_WISE_SOURCE_URL,
      sourceName: "AGMARKNET · data.gov.in (Variety-wise Daily)",
      apiKey: dataGovKey,
      district: options?.district,
      commodity: options?.commodity,
      stateField: "State",
      districtField: "District",
      commodityField: "Commodity",
    }),
    fetchCedaAgmarknetPrices({
      ...(options?.district ? { targetDistricts: [options.district] } : {}),
      lookbackDays: 45,
    }),
    fetchAuthorizedRemsFeed(),
  ]);

  const sources: SourceSyncDiagnostic[] = [
    ogdCurrent.diagnostic,
    ogdVariety.diagnostic,
    ceda.diagnostics,
    rems.diagnostics,
  ];

  // Combine records from all sources without overwriting different publishers or historical dates
  const allRecords = [
    ...ogdCurrent.records,
    ...ogdVariety.records,
    ...ceda.records,
    ...rems.records,
  ];
  const allUnmatched = Array.from(
    new Set([
      ...ogdCurrent.unmatchedMarkets,
      ...ogdVariety.unmatchedMarkets,
      ...ceda.unmatchedMarkets,
      ...rems.unmatchedMarkets,
    ]),
  ).sort();

  const totalFetched = sources.reduce((s, d) => s + d.recordsFetched, 0);
  const latestArrivalDate = allRecords.reduce<string | null>(
    (max, r) => (!max || r.priceDate > max ? r.priceDate : max),
    null,
  );
  const conflictsCount = countSourceConflicts(allRecords);

  const anySuccess = sources.some((s) => s.status === "success");
  const allMissingKeys = sources.every((s) => s.status === "missing_key");

  if (!anySuccess && allMissingKeys) {
    return {
      status: "missing_key",
      recordsFetched: 0,
      recordsNormalized: 0,
      recordsUpserted: 0,
      unmatchedMarkets: [],
      latestArrivalDate: null,
      lastSyncedAt: nowIso,
      datasetId: OFFICIAL_OGD_RESOURCE_ID,
      sourceUrl: OFFICIAL_OGD_SOURCE_URL,
      attribution: OFFICIAL_OGD_ATTRIBUTION,
      records: [],
      sources,
      conflictsCount: 0,
      message:
        "No live API key configured yet on the backend (data.gov.in, CEDA, or ReMS authorized feed). Administrators can import official KRAMA exports from the Admin Console.",
    };
  }

  const recordsUpserted = await persistNormalizedPrices(allRecords, {
    datasetId: ogdCurrent.records.length > 0 ? OFFICIAL_OGD_RESOURCE_ID : ceda.diagnostics.id,
    sourceUrl: ogdCurrent.records.length > 0 ? OFFICIAL_OGD_SOURCE_URL : CEDA_DOCS_URLFromDiag(),
    fetchedCount: totalFetched,
    unmatchedMarkets: allUnmatched,
    latestArrivalDate,
  });

  const summary: AgmarknetSyncSummary = {
    status: anySuccess ? (allRecords.length > 0 ? "success" : "partial") : "error",
    recordsFetched: totalFetched,
    recordsNormalized: allRecords.length,
    recordsUpserted,
    unmatchedMarkets: allUnmatched,
    latestArrivalDate,
    lastSyncedAt: nowIso,
    datasetId: OFFICIAL_OGD_RESOURCE_ID,
    sourceUrl: OFFICIAL_OGD_SOURCE_URL,
    attribution: OFFICIAL_OGD_ATTRIBUTION,
    records: allRecords,
    sources,
    conflictsCount,
    message:
      allRecords.length > 0
        ? `Synced ${allRecords.length} official historical record(s) across ${sources.filter((s) => s.recordsNormalized > 0).length} source(s) (latest: ${latestArrivalDate}${conflictsCount > 0 ? `, ${conflictsCount} cross-source variance(s) flagged` : ""}).`
        : "Connected to configured market sources, but no matching Karnataka records were returned.",
  };

  if (anySuccess && !options?.district && !options?.commodity) {
    memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, summary };
  }

  return summary;
}

function CEDA_DOCS_URLFromDiag(): string {
  return "https://api.ceda.ashoka.edu.in/documentation/";
}

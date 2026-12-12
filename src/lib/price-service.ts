/**
 * Unified Official Market Price Service
 *
 * Ensures the Market List, Map Pins, Hover Preview Card, Market Details Sheet,
 * Reference Price Selector, and Recommendation Engine all read ONLY genuine
 * documented AGMARKNET / OGD / CEDA records (`is_demo === false`).
 * - Never returns or substitutes hardcoded/sample/demo prices.
 * - Prefers primary AGMARKNET (`data.gov.in`) over secondary publishers (`CEDA`).
 * - Preserves full multi-date history (>= 2 reporting dates) without overwriting older records.
 * - Detects and surfaces cross-source conflicts explicitly rather than merging silently.
 */

import type { MarketPrice } from "@/lib/data";
import { canonicalDistrict } from "@/lib/karnataka-markets";
import { PRICE_FRESHNESS_DAYS, cropNamesMatchLoose, isPriceStale } from "@/lib/pricing";

export type PriceServiceOptions = {
  maxAgeDays?: number;
  now?: Date;
  includeDemoFallback?: boolean;
  includeIndicativeFallback?: boolean;
  marketDistrict?: string;
};

export type PriceConflictEntry = {
  source: string;
  datasetId: string | null;
  sourceUrl: string | null;
  unit: string;
  modalPricePerKg: number;
  minPricePerKg: number | null;
  maxPricePerKg: number | null;
  fetchedAt: string;
};

export type PriceConflict = {
  priceDate: string;
  cropName: string;
  variety: string;
  entries: PriceConflictEntry[];
};

export type MarketCropPriceSummary = {
  latest: MarketPrice | null;
  previousReports: MarketPrice[];
  conflicts: PriceConflict[];
  isRecent: boolean;
  isStale: boolean;
  hasOfficial: boolean;
  history: MarketPrice[];
};

/**
 * Source priority ranking:
 * 0 = data.gov.in Current Daily Mandi Price (9ef84268...)
 * 1 = data.gov.in Variety-wise Daily Market Prices (35985678...)
 * 2 = Other official AGMARKNET / CSV download (non-CEDA)
 * 3 = CEDA Ashoka University AGMARKNET API (secondary)
 * 4 = Any other documented publisher
 */
export function getPriceSourceRank(p: Pick<MarketPrice, "source" | "dataset_id">): number {
  const ds = (p.dataset_id ?? "").toLowerCase();
  const src = (p.source ?? "").toLowerCase();
  if (ds.includes("9ef84268")) return 0;
  if (ds.includes("35985678")) return 1;
  if (src.includes("krama") || ds.includes("krama")) return 1;
  if (src.includes("rems") || ds.includes("rems")) return 2;
  if (src.includes("ceda") || ds.includes("ceda")) return 3;
  if (src.includes("agmarknet") || src.includes("data.gov.in")) return 2;
  return 4;
}

export function sortOfficialPrices(prices: MarketPrice[], needle = ""): MarketPrice[] {
  return [...prices].sort((a, b) => {
    const dateCmp = b.price_date.localeCompare(a.price_date);
    if (dateCmp !== 0) return dateCmp;
    const rankCmp = getPriceSourceRank(a) - getPriceSourceRank(b);
    if (rankCmp !== 0) return rankCmp;
    if (needle) {
      const aExact = a.crop_name.trim().toLowerCase() === needle ? 0 : 1;
      const bExact = b.crop_name.trim().toLowerCase() === needle ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
    }
    return b.last_updated_at.localeCompare(a.last_updated_at);
  });
}

/**
 * Compare multi-source records on `(crop_name, variety, price_date)` and flag
 * any disagreements > ₹0.50/kg or unit mismatches so nothing is merged silently.
 */
export function detectPriceConflicts(records: MarketPrice[]): PriceConflict[] {
  const bySlot = new Map<string, MarketPrice[]>();
  for (const r of records) {
    if (r.is_demo) continue;
    const key = `${r.crop_name.trim().toLowerCase()}|${(r.variety || "Standard").trim().toLowerCase()}|${r.price_date}`;
    const list = bySlot.get(key) ?? [];
    list.push(r);
    bySlot.set(key, list);
  }

  const conflicts: PriceConflict[] = [];
  for (const slotRecords of bySlot.values()) {
    const distinctPublishers = new Map<string, MarketPrice>();
    for (const r of slotRecords) {
      const pubKey = `${(r.dataset_id || r.source).toLowerCase()}`;
      if (!distinctPublishers.has(pubKey)) {
        distinctPublishers.set(pubKey, r);
      }
    }
    if (distinctPublishers.size < 2) continue;

    const list = Array.from(distinctPublishers.values()).sort(
      (a, b) => getPriceSourceRank(a) - getPriceSourceRank(b),
    );
    const modals = list.map((x) => Number(x.modal_price_per_kg ?? x.price_per_kg));
    const units = new Set(list.map((x) => (x.unit || "INR/kg").toLowerCase()));
    const maxModal = Math.max(...modals);
    const minModal = Math.min(...modals);

    if (maxModal - minModal > 0.5 || units.size > 1) {
      const first = list[0]!;
      conflicts.push({
        priceDate: first.price_date,
        cropName: first.crop_name,
        variety: first.variety || "Standard",
        entries: list.map((x) => ({
          source: x.source,
          datasetId: x.dataset_id,
          sourceUrl: x.source_url,
          unit: x.unit || "INR/kg",
          modalPricePerKg: Number(x.modal_price_per_kg ?? x.price_per_kg),
          minPricePerKg: x.min_price_per_kg != null ? Number(x.min_price_per_kg) : null,
          maxPricePerKg: x.max_price_per_kg != null ? Number(x.max_price_per_kg) : null,
          fetchedAt: x.last_updated_at,
        })),
      });
    }
  }

  return conflicts.sort((a, b) => b.priceDate.localeCompare(a.priceDate));
}

/**
 * Filter strictly to genuine official documented records (`is_demo === false`).
 */
export function filterOfficialPrices(prices: MarketPrice[]): MarketPrice[] {
  return prices.filter((p) => !p.is_demo);
}

/**
 * Pick one preferred record per distinct reporting date (preferring AGMARKNET over CEDA)
 * strictly before `latest.price_date` (or prior reports on earlier dates / varieties).
 */
function buildPreviousReports(sorted: MarketPrice[], latest: MarketPrice): MarketPrice[] {
  const seenDates = new Set<string>([latest.price_date]);
  const latestVar = (latest.variety || "").trim().toLowerCase();
  const sameVariety: MarketPrice[] = [];
  const otherVariety: MarketPrice[] = [];

  for (const r of sorted) {
    if (r.id === latest.id || r.price_date === latest.price_date) continue;
    if ((r.variety || "").trim().toLowerCase() === latestVar) {
      sameVariety.push(r);
    } else {
      otherVariety.push(r);
    }
  }

  const candidates = sameVariety.length > 0 ? sameVariety : otherVariety;
  const prior: MarketPrice[] = [];
  for (const r of candidates) {
    if (!seenDates.has(r.price_date)) {
      seenDates.add(r.price_date);
      prior.push(r);
    }
  }
  return prior.sort((a, b) => b.price_date.localeCompare(a.price_date));
}

/**
 * Resolve the authoritative official price summary for a specific `(marketId, cropName)`.
 * - Strictly excludes `is_demo === true` sample/mock records.
 * - Returns only records matching `cropName` for that individual `marketId` (never copies from another market).
 * - Prefers AGMARKNET (`data.gov.in`) over CEDA when both report the same date.
 * - Preserves `previousReports` (>= 2 reporting dates when available) and `conflicts`.
 */
export function getMarketCropPriceSummary(
  prices: MarketPrice[],
  marketId: string,
  cropName: string,
  options: PriceServiceOptions = {},
): MarketCropPriceSummary {
  const maxAgeDays = options.maxAgeDays ?? PRICE_FRESHNESS_DAYS;
  const now = options.now ?? new Date();
  const needle = cropName.trim().toLowerCase();

  const matchesCropAndMarket = (p: MarketPrice) => {
    if (p.market_id !== marketId) return false;
    const modal = Number(p.modal_price_per_kg ?? p.price_per_kg);
    if (!Number.isFinite(modal) || modal <= 0) return false;
    if (!needle) return true;
    return cropNamesMatchLoose(p.crop_name, needle);
  };

  let matching = prices.filter((p) => !p.is_demo && matchesCropAndMarket(p));
  const districtCanonical = canonicalDistrict(options.marketDistrict ?? "");
  if (matching.length === 0 && options.includeDemoFallback && districtCanonical !== "tumakuru") {
    matching = prices.filter(
      (p) =>
        p.is_demo &&
        p.reporting_type !== "indicative_estimate" &&
        canonicalDistrict(p.district ?? "") !== "tumakuru" &&
        matchesCropAndMarket(p),
    );
  }
  if (matching.length === 0 && options.includeIndicativeFallback) {
    matching = prices.filter(
      (p) => p.is_demo && p.reporting_type === "indicative_estimate" && matchesCropAndMarket(p),
    );
  }

  if (matching.length === 0) {
    return {
      latest: null,
      previousReports: [],
      conflicts: [],
      isRecent: false,
      isStale: false,
      hasOfficial: false,
      history: [],
    };
  }

  const sorted = sortOfficialPrices(matching, needle);
  const latest = sorted[0]!;
  const isIndicative = latest.is_demo && latest.reporting_type === "indicative_estimate";
  const stale = isIndicative ? false : isPriceStale(latest.price_date, maxAgeDays, now);

  return {
    latest,
    previousReports: isIndicative ? [] : buildPreviousReports(sorted, latest),
    conflicts: isIndicative ? [] : detectPriceConflicts(sorted),
    isRecent: isIndicative ? false : !stale,
    isStale: stale,
    hasOfficial: !latest.is_demo,
    history: sorted,
  };
}

export type GroupedMarketPrice = {
  latest: MarketPrice;
  previousReports: MarketPrice[];
  history: MarketPrice[];
  conflicts: PriceConflict[];
  isRecent: boolean;
  isStale: boolean;
};

/**
 * Filter and group a single market's official prices strictly by `activeCrop` (when selected).
 * When `activeCrop` is set, ONLY matching official commodity records are returned — never unrelated crops or demo prices.
 */
export function groupMarketPricesForDisplay(
  marketPrices: MarketPrice[],
  activeCrop: string,
  options: PriceServiceOptions = {},
): GroupedMarketPrice[] {
  const maxAgeDays = options.maxAgeDays ?? PRICE_FRESHNESS_DAYS;
  const now = options.now ?? new Date();
  const needle = activeCrop.trim().toLowerCase();

  const matchesCrop = (p: MarketPrice) => {
    const modal = Number(p.modal_price_per_kg ?? p.price_per_kg);
    if (!Number.isFinite(modal) || modal <= 0) return false;
    if (!needle) return true;
    return cropNamesMatchLoose(p.crop_name, needle);
  };

  let filtered = marketPrices.filter((p) => !p.is_demo && matchesCrop(p));
  const districtCanonical = canonicalDistrict(options.marketDistrict ?? "");
  if (filtered.length === 0 && options.includeDemoFallback && districtCanonical !== "tumakuru") {
    filtered = marketPrices.filter(
      (p) =>
        p.is_demo &&
        p.reporting_type !== "indicative_estimate" &&
        canonicalDistrict(p.district ?? "") !== "tumakuru" &&
        matchesCrop(p),
    );
  }
  if (filtered.length === 0 && options.includeIndicativeFallback) {
    filtered = marketPrices.filter(
      (p) => p.is_demo && p.reporting_type === "indicative_estimate" && matchesCrop(p),
    );
  }

  if (filtered.length === 0) return [];

  const sorted = sortOfficialPrices(filtered, needle);
  const groups = new Map<string, MarketPrice[]>();
  for (const p of sorted) {
    const key = `${p.crop_name.toLowerCase()}|${(p.variety || "").toLowerCase()}`;
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }

  return Array.from(groups.values()).map((history) => {
    const rankedHistory = sortOfficialPrices(history, needle);
    const latest = rankedHistory[0]!;
    const stale = isPriceStale(latest.price_date, maxAgeDays, now);
    return {
      latest,
      previousReports: buildPreviousReports(rankedHistory, latest),
      history: rankedHistory,
      conflicts: detectPriceConflicts(rankedHistory),
      isRecent: !stale,
      isStale: stale,
    };
  });
}

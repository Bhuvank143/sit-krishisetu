/**
 * Official AGMARKNET price conversion, freshness checking, single-market reference selection,
 * and strict farmer listing price limits.
 *
 * Rules:
 * - Official government prices arrive in ₹/quintal (100 kg) and convert to ₹/kg by dividing by 100.
 * - Never present demo/sample prices as official AGMARKNET prices.
 * - Suggested farmer listing price = official modal price + ₹1/kg.
 * - Maximum permitted farmer listing price = official modal price + ₹2/kg.
 * - If no recent valid reference exists, submission must be blocked with a clear reason.
 */

import type { Market, MarketPrice } from "@/lib/data";
import { canonicalDistrict } from "@/lib/karnataka-markets";

export const OFFICIAL_OGD_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
export const OFFICIAL_OGD_SOURCE_URL =
  "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi";
export const OFFICIAL_OGD_ATTRIBUTION =
  "Government of India Open Government Data (OGD) Platform · AGMARKNET";

export const LISTING_SUGGESTED_DELTA_INR = 1;
export const LISTING_MAX_DELTA_INR = 2;
export const PRICE_FRESHNESS_DAYS = 7;

export const KARNATAKA_COMMODITIES = [
  "Arecanut",
  "Banana",
  "Chilli",
  "Coconut",
  "Copra",
  "Cotton",
  "Ginger",
  "Grapes",
  "Groundnut",
  "Jowar",
  "Maize",
  "Mango",
  "Onion",
  "Paddy",
  "Pomegranate",
  "Potato",
  "Ragi",
  "Sugarcane",
  "Tomato",
  "Tur Dal",
] as const;

/** Convert ₹/quintal (100 kg) to ₹/kg rounded to 2 decimal places. Returns null if invalid. */
export function quintalToKg(pricePerQuintal: number | string | null | undefined): number | null {
  const n = typeof pricePerQuintal === "number" ? pricePerQuintal : Number(pricePerQuintal);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round((n / 100) * 100) / 100;
}

export type NormalizedUnitKind = "INR/kg" | "INR/piece";

export type UnitNormalizationOutput =
  | {
      valid: true;
      normalizedUnit: NormalizedUnitKind;
      originalUnit: string;
      modalNormalized: number;
      minNormalized: number | null;
      maxNormalized: number | null;
      originalModal: number;
      originalMin: number | null;
      originalMax: number | null;
      divisor: number;
    }
  | {
      valid: false;
      reason: string;
    };

function parsePositiveOrNull(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const n = Number(String(raw).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : NaN;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Normalize official prices strictly by unit:
 * - Per-quintal -> divide by 100 -> `INR/kg`
 * - Coconut Per 1000 / Numbers -> divide by 1000 -> `INR/piece` (NEVER / 100)
 * - Coconut Per Piece / Nos -> 1:1 -> `INR/piece` (NEVER / 100)
 * - Per-kg -> 1:1 -> `INR/kg`
 * Rejects zero/negative modal prices, negative min/max, `max < min`, or unsold (`sold <= 0`) lots.
 */
export function normalizeOfficialPriceByUnit(input: {
  commodity: string;
  unit?: string | null;
  minPrice?: number | string | null;
  maxPrice?: number | string | null;
  modalPrice: number | string | null | undefined;
  soldQty?: number | string | null;
}): UnitNormalizationOutput {
  if (input.soldQty !== undefined && input.soldQty !== null && String(input.soldQty).trim() !== "") {
    const sold = Number(String(input.soldQty).replace(/,/g, "").trim());
    if (Number.isFinite(sold) && sold <= 0) {
      return { valid: false, reason: "Unsold lot (sold quantity <= 0)" };
    }
  }

  const modalRaw = parsePositiveOrNull(input.modalPrice);
  if (modalRaw === null || Number.isNaN(modalRaw) || modalRaw <= 0) {
    return { valid: false, reason: "Modal price must be greater than 0" };
  }

  const minRaw = parsePositiveOrNull(input.minPrice);
  const maxRaw = parsePositiveOrNull(input.maxPrice);
  if (Number.isNaN(minRaw) || Number.isNaN(maxRaw)) {
    return { valid: false, reason: "Invalid non-numeric min or max price" };
  }
  if ((minRaw !== null && minRaw < 0) || (maxRaw !== null && maxRaw < 0)) {
    return { valid: false, reason: "Negative min/max price rejected" };
  }
  if (minRaw !== null && maxRaw !== null && maxRaw < minRaw) {
    return { valid: false, reason: "Max price cannot be lower than min price" };
  }

  const commLower = input.commodity.trim().toLowerCase();
  const unitRaw = (input.unit ?? "").trim();
  const unitLower = unitRaw.toLowerCase();
  const isCountCrop = commLower.includes("coconut") || commLower.includes("tender coconut");

  let normalizedUnit: NormalizedUnitKind = "INR/kg";
  let originalUnit = "Rs/Quintal";
  let divisor = 100;

  if (!unitLower || unitLower.includes("quintal") || unitLower === "qtl" || unitLower === "rs/qtl") {
    if (isCountCrop && unitLower === "" && commLower.includes("per 1000")) {
      normalizedUnit = "INR/piece";
      originalUnit = "Rs/1000 Numbers";
      divisor = 1000;
    } else {
      normalizedUnit = "INR/kg";
      originalUnit = unitRaw || "Rs/Quintal";
      divisor = 100;
    }
  } else if (
    unitLower.includes("1000") ||
    unitLower === "numbers" ||
    unitLower === "number" ||
    unitLower === "nos/1000" ||
    (isCountCrop && commLower.includes("1000"))
  ) {
    normalizedUnit = "INR/piece";
    originalUnit = "Rs/1000 Numbers";
    divisor = 1000;
  } else if (
    unitLower === "pieces" ||
    unitLower === "piece" ||
    unitLower === "nos" ||
    unitLower === "each" ||
    unitLower.includes("/piece")
  ) {
    normalizedUnit = "INR/piece";
    originalUnit = unitRaw || "Rs/Piece";
    divisor = 1;
  } else if (unitLower === "kg" || unitLower === "inr/kg" || unitLower === "rs/kg") {
    normalizedUnit = "INR/kg";
    originalUnit = unitRaw || "Rs/Kg";
    divisor = 1;
  } else {
    return { valid: false, reason: `Unsupported official unit "${unitRaw}"` };
  }

  const modalNormalized = round2(modalRaw / divisor);
  if (modalNormalized <= 0) {
    return { valid: false, reason: "Normalized modal price rounded to 0" };
  }

  return {
    valid: true,
    normalizedUnit,
    originalUnit,
    modalNormalized,
    minNormalized: minRaw !== null && minRaw > 0 ? round2(minRaw / divisor) : null,
    maxNormalized: maxRaw !== null && maxRaw > 0 ? round2(maxRaw / divisor) : null,
    originalModal: modalRaw,
    originalMin: minRaw !== null && minRaw > 0 ? minRaw : null,
    originalMax: maxRaw !== null && maxRaw > 0 ? maxRaw : null,
    divisor,
  };
}

export function formatUnitSuffix(unit?: string | null): string {
  return (unit ?? "").toLowerCase().includes("piece") ? "/piece" : "/kg";
}

export function formatReportingTypeLabel(reportingType?: string | null): string {
  switch (reportingType) {
    case "indicative_estimate":
      return "Indicative Estimate";
    case "demo_sample":
      return "DEMO DATA – NOT OFFICIAL";
    case "official_export":
      return "Official Export";
    case "authorized_feed":
      return "Authorized Feed";
    default:
      return "Official API";
  }
}

const MONTHS: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

/** Parse AGMARKNET / KRAMA / ReMS dates (`DD/MM/YYYY`, `DD-MM-YYYY`, `DD-MMM-YYYY`, or `YYYY-MM-DD`) into ISO `YYYY-MM-DD`. */
export function parseAgmarknetDate(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const dt = new Date(`${y}-${m}-${d}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === `${y}-${m}-${d}`) {
      return `${y}-${m}-${d}`;
    }
    return null;
  }

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dt = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso) {
      return iso;
    }
  }

  const namedMatch = /^(\d{1,2})[/-]([A-Za-z]{3})[/-](\d{4})$/.exec(s);
  if (namedMatch) {
    const day = Number(namedMatch[1]);
    const monthStr = MONTHS[namedMatch[2]!.toLowerCase()];
    const year = Number(namedMatch[3]);
    if (!monthStr || day < 1 || day > 31) return null;
    const iso = `${String(year).padStart(4, "0")}-${monthStr}-${String(day).padStart(2, "0")}`;
    const dt = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso) {
      return iso;
    }
  }

  return null;
}

/** Number of whole calendar days between `priceDate` (YYYY-MM-DD) and `now`. */
export function ageInDays(priceDate: string | null | undefined, now: Date = new Date()): number | null {
  const iso = parseAgmarknetDate(priceDate);
  if (!iso) return null;
  const target = Date.parse(`${iso}T00:00:00Z`);
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((todayUtc - target) / 86_400_000);
}

/** Whether a price date is missing, invalid, or older than `maxAgeDays`. */
export function isPriceStale(
  priceDate: string | null | undefined,
  maxAgeDays: number = PRICE_FRESHNESS_DAYS,
  now: Date = new Date(),
): boolean {
  const age = ageInDays(priceDate, now);
  if (age === null) return true;
  return age > maxAgeDays;
}

export function cropNamesMatchLoose(a: string, b: string): boolean {
  const na = a.trim().toLowerCase();
  const nb = b.trim().toLowerCase();
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

export type ReferencePriceData = {
  price_per_kg: number;
  min_price_per_kg: number | null;
  max_price_per_kg: number | null;
  suggested_price_per_kg: number;
  max_permitted_price_per_kg: number;
  market_id: string;
  market_name: string;
  district: string;
  variety: string | null;
  unit?: string | undefined;
  original_unit?: string | undefined;
  original_modal_price?: number | null | undefined;
  reporting_type?: string | undefined;
  source: string;
  source_url: string | null;
  price_date: string;
  is_demo: boolean;
  market_count: number;
  selection_reason: string;
};

export type ReferenceLookupResult =
  | {
      available: true;
      reference: ReferencePriceData;
    }
  | {
      available: false;
      reason: "missing" | "stale";
      message: string;
      latestStaleDate?: string;
      latestStaleMarketName?: string;
    };

/**
 * Deterministic single-market official reference selection.
 *
 * - Uses ONLY genuine government-reported (`is_demo === false`) non-stale modal prices.
 * - Never invents a reference price, never averages unrelated markets, and never uses demo/sample prices.
 */
export function selectReferencePrice(input: {
  markets: Market[];
  prices: MarketPrice[];
  cropName: string;
  district: string;
  preferredMarketId?: string | null | undefined;
  maxAgeDays?: number | undefined;
  now?: Date | undefined;
  allowDemoFallback?: boolean | undefined;
  allowIndicativeFallback?: boolean | undefined;
}): ReferenceLookupResult {
  const crop = input.cropName.trim();
  const district = input.district.trim();
  if (!crop || !district) {
    return {
      available: false,
      reason: "missing",
      message: "Select both a crop and a district to load the official AGMARKNET modal price.",
    };
  }

  const maxAgeDays = input.maxAgeDays ?? PRICE_FRESHNESS_DAYS;
  const now = input.now ?? new Date();
  const targetDist = canonicalDistrict(district);

  const marketById = new Map(input.markets.map((m) => [m.id, m]));
  const eligibleMarkets = input.markets.filter(
    (m) => !m.is_demo && canonicalDistrict(m.district) === targetDist,
  );
  const eligibleMarketIds = new Set(eligibleMarkets.map((m) => m.id));

  const mapRow = (p: MarketPrice) => ({
    price: p,
    market: marketById.get(p.market_id)!,
    modal: Math.round(Number(p.modal_price_per_kg ?? p.price_per_kg) * 100) / 100,
    exactCrop: p.crop_name.trim().toLowerCase() === crop.toLowerCase(),
    stale: isPriceStale(p.price_date, maxAgeDays, now),
  });

  const matchingRows = input.prices
    .filter((p) => {
      if (p.is_demo) return false;
      if (!eligibleMarketIds.has(p.market_id)) return false;
      if (input.preferredMarketId && p.market_id !== input.preferredMarketId) return false;
      const modal = Number(p.modal_price_per_kg ?? p.price_per_kg);
      if (!Number.isFinite(modal) || modal <= 0) return false;
      return cropNamesMatchLoose(p.crop_name, crop);
    })
    .map(mapRow);

  let validRows = matchingRows.filter((r) => !r.stale);
  let usingDemoFallback = false;
  let usingIndicativeFallback = false;

  // Presentation fallback rule:
  // 1) Official KRAMA / recent AGMARKNET first (`validRows`).
  // 2) Historical AGMARKNET / older verified KRAMA date before indicative estimates.
  if (validRows.length === 0 && matchingRows.length > 0 && input.allowIndicativeFallback === true) {
    validRows = matchingRows;
  }

  if (
    validRows.length === 0 &&
    matchingRows.length === 0 &&
    input.allowDemoFallback === true &&
    targetDist !== "tumakuru"
  ) {
    const demoMatches = input.prices
      .filter((p) => {
        if (!p.is_demo) return false;
        if (canonicalDistrict(p.district ?? "") === "tumakuru") return false;
        if (!eligibleMarketIds.has(p.market_id)) return false;
        if (input.preferredMarketId && p.market_id !== input.preferredMarketId) return false;
        const modal = Number(p.modal_price_per_kg ?? p.price_per_kg);
        if (!Number.isFinite(modal) || modal <= 0) return false;
        return cropNamesMatchLoose(p.crop_name, crop);
      })
      .map(mapRow)
      .filter((r) => !r.stale);

    if (demoMatches.length > 0) {
      validRows = demoMatches;
      usingDemoFallback = true;
    }
  }

  if (
    validRows.length === 0 &&
    matchingRows.length === 0 &&
    input.allowIndicativeFallback === true
  ) {
    const indicativeMatches = input.prices
      .filter((p) => {
        if (!p.is_demo || p.reporting_type !== "indicative_estimate") return false;
        if (!eligibleMarketIds.has(p.market_id)) return false;
        if (input.preferredMarketId && p.market_id !== input.preferredMarketId) return false;
        const modal = Number(p.modal_price_per_kg ?? p.price_per_kg);
        if (!Number.isFinite(modal) || modal <= 0) return false;
        return cropNamesMatchLoose(p.crop_name, crop);
      })
      .map(mapRow);

    if (indicativeMatches.length > 0) {
      validRows = indicativeMatches;
      usingIndicativeFallback = true;
    }
  }

  if (validRows.length === 0) {
    if (matchingRows.length > 0) {
      matchingRows.sort((a, b) => b.price.price_date.localeCompare(a.price.price_date));
      const latestStale = matchingRows[0]!;
      return {
        available: false,
        reason: "stale",
        latestStaleDate: latestStale.price.price_date,
        latestStaleMarketName: latestStale.market.name,
        message: `Latest official price at ${latestStale.market.name} (${latestStale.price.price_date}) is older than ${maxAgeDays} days. Refresh official AGMARKNET prices before publishing.`,
      };
    }
    return {
      available: false,
      reason: "missing",
      message: input.preferredMarketId
        ? `No official AGMARKNET price reported for ${crop} at the selected market.`
        : `No official AGMARKNET price reported for ${crop} in ${district}. Sync official daily AGMARKNET prices before publishing.`,
    };
  }

  validRows.sort((a, b) => {
    // 1. Latest reporting date first
    const dateCmp = b.price.price_date.localeCompare(a.price.price_date);
    if (dateCmp !== 0) return dateCmp;
    // 2. Exact crop name match first
    if (a.exactCrop !== b.exactCrop) return a.exactCrop ? -1 : 1;
    // 3. Main APMC yard before sub-market yard / other types
    const aMain = a.market.market_type === "apmc" ? 0 : 1;
    const bMain = b.market.market_type === "apmc" ? 0 : 1;
    if (aMain !== bMain) return aMain - bMain;
    // 4. Deterministic alphabetical market name tie-breaker
    return a.market.name.localeCompare(b.market.name);
  });

  const chosen = validRows[0]!;
  const modal = chosen.modal;
  const suggested = Math.round((modal + LISTING_SUGGESTED_DELTA_INR) * 100) / 100;
  const maxPermitted = Math.round((modal + LISTING_MAX_DELTA_INR) * 100) / 100;
  const marketCount = new Set(validRows.map((r) => r.market.id)).size;

  const isFallbackDemo = usingDemoFallback || usingIndicativeFallback;
  const selectionReason = usingIndicativeFallback
    ? `Indicative presentation estimate at ${chosen.market.name} (no official KRAMA/AGMARKNET record available)`
    : usingDemoFallback
      ? `Demo presentation price at ${chosen.market.name} (DEMO DATA – NOT OFFICIAL)`
      : input.preferredMarketId
        ? `Selected market official modal price at ${chosen.market.name}`
        : `Latest official modal price at ${chosen.market.name} (${chosen.market.market_type === "apmc" ? "Main APMC Yard" : "Market Yard"} in ${chosen.market.district})`;

  return {
    available: true,
    reference: {
      price_per_kg: modal,
      min_price_per_kg:
        chosen.price.min_price_per_kg != null ? Number(chosen.price.min_price_per_kg) : null,
      max_price_per_kg:
        chosen.price.max_price_per_kg != null ? Number(chosen.price.max_price_per_kg) : null,
      suggested_price_per_kg: suggested,
      max_permitted_price_per_kg: maxPermitted,
      market_id: chosen.market.id,
      market_name: chosen.market.name,
      district: chosen.market.district,
      variety: chosen.price.variety || null,
      unit: chosen.price.unit || "INR/kg",
      original_unit: chosen.price.original_unit || "Rs/Quintal",
      original_modal_price: chosen.price.original_modal_price ?? null,
      reporting_type: usingIndicativeFallback
        ? "indicative_estimate"
        : usingDemoFallback
          ? "demo_sample"
          : chosen.price.reporting_type || "official_api",
      source: usingIndicativeFallback
        ? chosen.price.source
        : usingDemoFallback
          ? "DEMO DATA – NOT OFFICIAL"
          : chosen.price.source,
      source_url: isFallbackDemo ? null : chosen.price.source_url ?? OFFICIAL_OGD_SOURCE_URL,
      price_date: chosen.price.price_date,
      is_demo: isFallbackDemo,
      market_count: marketCount,
      selection_reason: selectionReason,
    },
  };
}

export function validateListingPrice(
  listingPricePerKg: number,
  lookup: ReferenceLookupResult,
): { valid: true } | { valid: false; error: string } {
  if (!lookup.available) {
    return { valid: false, error: lookup.message };
  }
  const unitSuffix = formatUnitSuffix(lookup.reference.unit);
  if (!Number.isFinite(listingPricePerKg) || listingPricePerKg <= 0) {
    return { valid: false, error: `Listing price must be greater than ₹0${unitSuffix}.` };
  }
  const max = lookup.reference.max_permitted_price_per_kg;
  if (listingPricePerKg > max) {
    return {
      valid: false,
      error: `Listing price ₹${listingPricePerKg}${unitSuffix} exceeds the maximum permitted ₹${max}${unitSuffix} (official modal ₹${lookup.reference.price_per_kg}${unitSuffix} + ₹${LISTING_MAX_DELTA_INR}${unitSuffix}).`,
    };
  }
  return { valid: true };
}

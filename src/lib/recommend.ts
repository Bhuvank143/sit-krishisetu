import type { Demand, Market, MarketPrice, Vehicle } from "@/lib/data";
import { haversineKm, type LatLng } from "@/lib/geo";
import { getMarketCropPriceSummary } from "@/lib/price-service";
import { PRICE_FRESHNESS_DAYS } from "@/lib/pricing";

/** Deterministic market comparison. AI only explains these numbers; it never produces them. */

export const ROAD_FACTOR = 1.3; // straight-line km → approximate road km
export const DEFAULT_RATE_PER_KM = 22; // fallback rate for a mini truck (₹/km), used when no vehicle rates exist
export const HANDLING_PER_KG = 0.5; // estimated loading/unloading cost (₹/kg)
export const MARKET_FEE_PCT = 0.01; // APMC market fee / commission (1% of gross)
export const MINI_TRUCK_CAPACITY_KG = 1500;

export type MarketOption = {
  id: string;
  name: string;
  pricePerKg: number;
  distanceKm: number;
  rating: number | null;
};

export type Evaluated = MarketOption & {
  gross: number;
  transport: number;
  handling: number;
  fees: number;
  net: number;
  trips: number;
};

/** One-way trips needed × distance × rate (round trip not charged to the farmer). */
export function transportCost(
  distanceKm: number,
  qtyKg: number,
  ratePerKm: number,
  capacityKg = MINI_TRUCK_CAPACITY_KG,
) {
  const trips = Math.max(1, Math.ceil(qtyKg / capacityKg));
  return { trips, cost: Math.round(distanceKm * ratePerKm * trips) };
}

export function evaluate(
  m: MarketOption,
  qtyKg: number,
  ratePerKm: number,
  options?: { capacityKg?: number; feePct?: number },
): Evaluated {
  const gross = Math.round(qtyKg * m.pricePerKg);
  const { trips, cost: transport } = transportCost(
    m.distanceKm,
    qtyKg,
    ratePerKm,
    options?.capacityKg ?? MINI_TRUCK_CAPACITY_KG,
  );
  const handling = Math.round(qtyKg * HANDLING_PER_KG);
  const feePct = options?.feePct ?? MARKET_FEE_PCT;
  const fees = Math.round(gross * feePct);
  return {
    ...m,
    gross,
    transport,
    handling,
    fees,
    net: gross - transport - handling - fees,
    trips,
  };
}

/** Rank by estimated net return; rating breaks ties. */
export function topMarkets(
  options: MarketOption[],
  qtyKg: number,
  ratePerKm: number,
  n = 3,
): Evaluated[] {
  return options
    .map((m) => evaluate(m, qtyKg, ratePerKm))
    .sort((a, b) => b.net - a.net || (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, n);
}

/** Transport cost share proportional to each member's weight. */
export function shareByWeight(totalCost: number, memberKg: number, totalKg: number) {
  if (totalKg <= 0) return 0;
  return Math.round((totalCost * memberKg) / totalKg);
}

/** Flexible crop name matching (e.g. "Yelakki Banana" ↔ "Banana"). */
export function cropNamesMatch(a: string, b: string): boolean {
  const na = a.trim().toLowerCase();
  const nb = b.trim().toLowerCase();
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

const DIRECT_BUYER_TYPES = new Set([
  "private",
  "private_buyer",
  "supermarket",
  "hotel",
  "restaurant",
  "processor",
]);

export function feeRateForMarketType(marketType: string): number {
  return DIRECT_BUYER_TYPES.has(marketType.toLowerCase()) ? 0 : MARKET_FEE_PCT;
}

export type RankedMarketRecommendation = Evaluated & {
  market: Market;
  priceRecord: MarketPrice;
  priceDate: string;
  priceSource: string;
  priceUnit: string;
  originalUnit: string;
  originalModalPrice: number | null;
  arrivalsQty: number | null;
  arrivalsUnit: string | null;
  reportingType: string;
  otherExpenses: number;
  distanceSource: "google_routes" | "estimated_road";
  ratePerKmUsed: number;
  vehicleCapacityUsed: number;
  rateIsEstimated: boolean;
  feePctUsed: number;
  demandCount: number;
  demandKg: number;
  priceIsDemo: boolean;
  highlights: string[];
};

export type RankMarketsInput = {
  markets: Market[];
  prices: MarketPrice[];
  demands: Demand[];
  vehicles: Vehicle[];
  cropName: string;
  quantityKg: number;
  origin: LatLng;
  roadDistancesKm?: Record<string, number>;
  limit?: number;
  maxPriceAgeDays?: number;
  now?: Date;
  includeDemoFallback?: boolean;
  includeIndicativeFallback?: boolean;
};

function findBestPriceForMarket(
  prices: MarketPrice[],
  market: Market,
  cropName: string,
  options: { maxAgeDays: number; now: Date; includeDemoFallback?: boolean; includeIndicativeFallback?: boolean },
): { price: MarketPrice; isRecent: boolean } | undefined {
  const officialSummary = getMarketCropPriceSummary(prices, market.id, cropName, {
    maxAgeDays: options.maxAgeDays,
    now: options.now,
    marketDistrict: market.district,
  });
  if (officialSummary.latest && !officialSummary.latest.is_demo) {
    // Allow historical official prices (>7d) when indicative fallback presentation mode is enabled
    if (officialSummary.isRecent || options.includeIndicativeFallback) {
      return { price: officialSummary.latest, isRecent: officialSummary.isRecent };
    }
    return undefined;
  }

  if (options.includeDemoFallback || options.includeIndicativeFallback) {
    const fallbackSummary = getMarketCropPriceSummary(prices, market.id, cropName, {
      maxAgeDays: options.maxAgeDays,
      now: options.now,
      includeDemoFallback: Boolean(options.includeDemoFallback),
      includeIndicativeFallback: Boolean(options.includeIndicativeFallback),
      marketDistrict: market.district,
    });
    if (fallbackSummary.latest) {
      return { price: fallbackSummary.latest, isRecent: false };
    }
  }
  return undefined;
}

function cheapestVehicleForLoad(
  vehicles: Vehicle[],
  distanceKm: number,
  quantityKg: number,
): { ratePerKm: number; capacityKg: number; isEstimated: boolean } {
  const available = vehicles.filter((v) => v.available && Number(v.capacity_kg) > 0);
  if (available.length === 0) {
    return {
      ratePerKm: DEFAULT_RATE_PER_KM,
      capacityKg: MINI_TRUCK_CAPACITY_KG,
      isEstimated: true,
    };
  }
  let best = available[0]!;
  let bestCost = Infinity;
  for (const v of available) {
    const { cost } = transportCost(distanceKm, quantityKg, Number(v.rate_per_km), Number(v.capacity_kg));
    if (cost < bestCost) {
      bestCost = cost;
      best = v;
    }
  }
  return {
    ratePerKm: Number(best.rate_per_km),
    capacityKg: Number(best.capacity_kg),
    isEstimated: false,
  };
}

/**
 * Deterministic market recommendation ranking using real recorded crop prices,
 * road/estimated distance, available vehicle rates, APMC vs direct buyer fees,
 * and open buyer demand signals.
 */
export function rankMarketsForCrop({
  markets,
  prices,
  demands,
  vehicles,
  cropName,
  quantityKg,
  origin,
  roadDistancesKm = {},
  limit = 3,
  maxPriceAgeDays = PRICE_FRESHNESS_DAYS,
  now = new Date(),
  includeDemoFallback = false,
  includeIndicativeFallback = false,
}: RankMarketsInput): RankedMarketRecommendation[] {
  if (!cropName.trim() || !Number.isFinite(quantityKg) || quantityKg <= 0) {
    return [];
  }

  const evaluated: RankedMarketRecommendation[] = [];

  for (const market of markets) {
    if (market.is_demo) continue;
    const match = findBestPriceForMarket(prices, market, cropName, {
      maxAgeDays: maxPriceAgeDays,
      now,
      includeDemoFallback,
      includeIndicativeFallback,
    });
    if (!match) continue;
    const priceRecord = match.price;

    const googleKm = roadDistancesKm[market.id];
    const hasGoogleKm = typeof googleKm === "number" && Number.isFinite(googleKm) && googleKm > 0;
    const distanceKm = hasGoogleKm
      ? Math.round(googleKm * 10) / 10
      : Math.max(1, Math.round(haversineKm(origin, market) * ROAD_FACTOR * 10) / 10);

    const vehicleChoice = cheapestVehicleForLoad(vehicles, distanceKm, quantityKg);
    const feePctUsed = feeRateForMarketType(market.market_type);
    const modalPrice = Number(priceRecord.modal_price_per_kg ?? priceRecord.price_per_kg);
    const priceUnit = priceRecord.unit || "INR/kg";

    const calc = evaluate(
      {
        id: market.id,
        name: market.name,
        pricePerKg: modalPrice,
        distanceKm,
        rating: market.rating,
      },
      quantityKg,
      vehicleChoice.ratePerKm,
      { capacityKg: vehicleChoice.capacityKg, feePct: feePctUsed },
    );
    const handlingAdjusted = priceUnit === "INR/piece" ? 0 : calc.handling;
    const netAdjusted = calc.gross - calc.transport - handlingAdjusted - calc.fees;

    const matchingDemands = demands.filter((d) => {
      if (d.status !== "open" || !cropNamesMatch(d.crop_name, cropName)) return false;
      const loc = d.delivery_location.toLowerCase();
      return (
        loc.includes(market.district.toLowerCase()) ||
        loc.includes(market.name.toLowerCase()) ||
        Boolean(market.taluk && loc.includes(market.taluk.toLowerCase()))
      );
    });
    const demandCount = matchingDemands.length;
    const demandKg = matchingDemands.reduce((sum, d) => sum + Number(d.quantity_kg), 0);

    evaluated.push({
      ...calc,
      handling: handlingAdjusted,
      net: netAdjusted,
      market,
      priceRecord,
      priceDate: priceRecord.price_date,
      priceSource: priceRecord.source,
      priceUnit,
      originalUnit: priceRecord.original_unit || "Rs/Quintal",
      originalModalPrice: priceRecord.original_modal_price ?? null,
      arrivalsQty: priceRecord.arrivals_qty ?? null,
      arrivalsUnit: priceRecord.arrivals_unit ?? null,
      reportingType: priceRecord.reporting_type || "official_api",
      otherExpenses: handlingAdjusted + calc.fees,
      distanceSource: hasGoogleKm ? "google_routes" : "estimated_road",
      ratePerKmUsed: vehicleChoice.ratePerKm,
      vehicleCapacityUsed: vehicleChoice.capacityKg,
      rateIsEstimated: vehicleChoice.isEstimated,
      feePctUsed,
      demandCount,
      demandKg,
      priceIsDemo: Boolean(priceRecord.is_demo || market.is_demo),
      highlights: [],
    });
  }

  // Verified official recommendations ALWAYS rank before indicative/demo estimates
  evaluated.sort(
    (a, b) =>
      Number(a.priceIsDemo) - Number(b.priceIsDemo) ||
      b.net - a.net ||
      b.demandCount - a.demandCount ||
      (b.rating ?? 0) - (a.rating ?? 0) ||
      a.distanceKm - b.distanceKm,
  );

  const top = evaluated.slice(0, limit);
  if (top.length > 0) {
    const minDist = Math.min(...top.map((r) => r.distanceKm));
    const maxPrice = Math.max(...top.map((r) => r.pricePerKg));
    top.forEach((item, idx) => {
      const tags: string[] = [];
      if (idx === 0) tags.push("Highest net return");
      if (item.pricePerKg === maxPrice && idx !== 0) tags.push("Top crop price");
      if (item.distanceKm === minDist) tags.push("Closest option");
      if (item.demandCount > 0) tags.push(`${item.demandCount} open buyer demand${item.demandCount > 1 ? "s" : ""}`);
      if (item.feePctUsed === 0) tags.push("Zero APMC fee");
      item.highlights = tags.slice(0, 3);
    });
  }

  return top;
}

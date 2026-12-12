/**
 * Indicative Presentation Fallback Prices for Complete Crop Coverage
 *
 * STRICT DATA INTEGRITY RULES:
 * 1. Priority is ALWAYS Official KRAMA -> Historical AGMARKNET -> Indicative Estimate.
 * 2. NEVER creates an entry if ANY official/historical record (`is_demo === false`)
 *    already exists for that `(market_id, crop_name)` pair.
 * 3. NEVER fabricates a reporting date (`price_date: ""`) and NEVER attributes
 *    generated values to AGMARKNET or KRAMA.
 * 4. Produces deterministic yard-specific min/modal/max prices (never copying another
 *    market verbatim) using realistic Karnataka units (`INR/piece` for Coconut,
 *    `INR/kg` for weight crops).
 */

import type { Market, MarketPrice } from "@/lib/data";
import { KARNATAKA_COMMODITIES, cropNamesMatchLoose } from "@/lib/pricing";

export const INDICATIVE_ESTIMATE_SOURCE = "Indicative Presentation Estimate (Not Official)";
export const INDICATIVE_ESTIMATE_DATASET_ID = "indicative-presentation-fallback";

type CropBaseline = {
  modalPerUnit: number;
  spreadPct: number;
  unit: "INR/kg" | "INR/piece";
  originalUnit: string;
  multiplier: number;
  grade: string;
};

const COMMODITY_BASELINES: Record<string, CropBaseline> = {
  Arecanut: { modalPerUnit: 345, spreadPct: 0.14, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "FAQ" },
  Banana: { modalPerUnit: 42, spreadPct: 0.16, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Average" },
  Chilli: { modalPerUnit: 158, spreadPct: 0.15, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "FAQ" },
  Coconut: { modalPerUnit: 22, spreadPct: 0.18, unit: "INR/piece", originalUnit: "Rs/1000 Numbers", multiplier: 1000, grade: "Medium" },
  Copra: { modalPerUnit: 286, spreadPct: 0.10, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "FAQ" },
  Cotton: { modalPerUnit: 72, spreadPct: 0.08, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Medium" },
  Ginger: { modalPerUnit: 58, spreadPct: 0.18, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "FAQ" },
  Grapes: { modalPerUnit: 68, spreadPct: 0.18, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Average" },
  Groundnut: { modalPerUnit: 74, spreadPct: 0.10, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Average" },
  Jowar: { modalPerUnit: 36, spreadPct: 0.10, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "FAQ" },
  Maize: { modalPerUnit: 28, spreadPct: 0.10, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "FAQ" },
  Mango: { modalPerUnit: 62, spreadPct: 0.20, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Average" },
  Onion: { modalPerUnit: 34, spreadPct: 0.20, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Medium" },
  Paddy: { modalPerUnit: 27, spreadPct: 0.10, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Common" },
  Pomegranate: { modalPerUnit: 112, spreadPct: 0.16, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Average" },
  Potato: { modalPerUnit: 21, spreadPct: 0.18, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Local" },
  Ragi: { modalPerUnit: 36, spreadPct: 0.10, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Local" },
  Sugarcane: { modalPerUnit: 3.3, spreadPct: 0.08, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "FAQ" },
  Tomato: { modalPerUnit: 20, spreadPct: 0.22, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "Average" },
  "Tur Dal": { modalPerUnit: 96, spreadPct: 0.10, unit: "INR/kg", originalUnit: "Rs/Quintal", multiplier: 100, grade: "FAQ" },
};

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Generates clearly-marked indicative fallback records ONLY for `(market, crop)` pairs
 * that lack verified official KRAMA or AGMARKNET records.
 */
export function createIndicativePresentationPrices(
  markets: Market[],
  existingOfficialPrices: MarketPrice[],
  extraCropNames: string[] = [],
  now: Date = new Date(),
): MarketPrice[] {
  const verifiedByMarket = new Map<string, MarketPrice[]>();
  for (const p of existingOfficialPrices) {
    if (p.is_demo) continue;
    const list = verifiedByMarket.get(p.market_id) ?? [];
    list.push(p);
    verifiedByMarket.set(p.market_id, list);
  }

  const supportedCrops = Array.from(
    new Set<string>([...KARNATAKA_COMMODITIES, ...extraCropNames.map((c) => c.trim()).filter(Boolean)]),
  );

  const nowIso = now.toISOString();
  const out: MarketPrice[] = [];

  for (const market of markets) {
    if (market.is_demo) continue;
    const officialForMarket = verifiedByMarket.get(market.id) ?? [];
    const mainPremium = market.market_type === "apmc" ? 1.02 : 0.985;

    for (const crop of supportedCrops) {
      // Never override any verified official KRAMA / AGMARKNET record
      const hasVerified = officialForMarket.some((p) => cropNamesMatchLoose(p.crop_name, crop));
      if (hasVerified) continue;

      const base =
        COMMODITY_BASELINES[crop] ??
        COMMODITY_BASELINES[
          Object.keys(COMMODITY_BASELINES).find((k) => cropNamesMatchLoose(k, crop)) ?? ""
        ] ?? {
          modalPerUnit: 38,
          spreadPct: 0.14,
          unit: "INR/kg" as const,
          originalUnit: "Rs/Quintal",
          multiplier: 100,
          grade: "Average",
        };

      // Deterministic yard-specific offset (-9% to +9%) so each market has distinct figures
      const hash = deterministicHash(`${market.slug || market.id}|${crop.toLowerCase()}`);
      const marketFactor = 0.91 + (hash / 999) * 0.18;
      const modal = Math.max(1, round2(base.modalPerUnit * mainPremium * marketFactor));
      const min = Math.max(0.5, round2(modal * (1 - base.spreadPct)));
      const max = round2(modal * (1 + base.spreadPct));

      out.push({
        id: `ind-${market.slug || market.id}-${crop}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
        market_id: market.id,
        crop_name: crop,
        commodity: crop,
        variety: "Indicative",
        grade: base.grade,
        state: market.state,
        district: market.district,
        market_name: market.name,
        price_per_kg: modal,
        modal_price_per_kg: modal,
        min_price_per_kg: min,
        max_price_per_kg: max,
        unit: base.unit,
        original_unit: base.originalUnit,
        original_min_price: Math.round(min * base.multiplier),
        original_max_price: Math.round(max * base.multiplier),
        original_modal_price: Math.round(modal * base.multiplier),
        raw_modal_quintal: base.multiplier === 100 ? Math.round(modal * 100) : null,
        arrivals_qty: null,
        arrivals_unit: null,
        reporting_type: "indicative_estimate",
        // Never invent a reporting date for illustrative estimates
        price_date: "",
        source: INDICATIVE_ESTIMATE_SOURCE,
        dataset_id: INDICATIVE_ESTIMATE_DATASET_ID,
        source_url: null,
        is_demo: true,
        last_updated_at: nowIso,
        created_at: nowIso,
      });
    }
  }

  return out;
}

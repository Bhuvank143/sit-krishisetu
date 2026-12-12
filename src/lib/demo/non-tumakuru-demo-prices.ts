/**
 * Local Presentation Demo Prices for Non-Tumakuru Karnataka Districts
 *
 * STRICT DATA INTEGRITY RULES:
 * - Every record created here has `is_demo: true`, `reporting_type: "demo_sample"`,
 *   and `source: "DEMO DATA – NOT OFFICIAL"`.
 * - NEVER creates records for Tumakuru district markets (`canonicalDistrict(m.district) === "tumakuru"`).
 *   Tumakuru uses exclusively imported official KRAMA records (`is_demo: false`).
 * - Never used when Local Demo Mode is off or in live official-only backend paths.
 */

import type { Market, MarketPrice } from "@/lib/data";
import { canonicalDistrict } from "@/lib/karnataka-markets";

export const DEMO_NOT_OFFICIAL_SOURCE = "DEMO DATA – NOT OFFICIAL";
export const DEMO_NOT_OFFICIAL_DATASET_ID = "demo-presentation-sample";

type DemoSeedTemplate = {
  districtCanonical: string;
  slugHints: string[];
  cropName: string;
  variety: string;
  grade: string;
  unit: "INR/kg" | "INR/piece";
  originalUnit: string;
  multiplier: number;
  modalLatest: number;
  minLatest: number;
  maxLatest: number;
  modalPrev: number;
};

const NON_TUMAKURU_TEMPLATES: DemoSeedTemplate[] = [
  // Mandya
  {
    districtCanonical: "mandya",
    slugHints: ["apmc-mandya", "apmc-maddur", "apmc-pandavapura"],
    cropName: "Banana",
    variety: "Yelakki",
    grade: "Grade A",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 42,
    minLatest: 38,
    maxLatest: 46,
    modalPrev: 40,
  },
  {
    districtCanonical: "mandya",
    slugHints: ["apmc-mandya", "apmc-kr-pet", "apmc-malavalli"],
    cropName: "Ragi",
    variety: "Local",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 36,
    minLatest: 34,
    maxLatest: 39,
    modalPrev: 35,
  },
  {
    districtCanonical: "mandya",
    slugHints: ["apmc-mandya", "apmc-maddur"],
    cropName: "Coconut",
    variety: "Medium",
    grade: "FAQ",
    unit: "INR/piece",
    originalUnit: "Rs/1000 Numbers",
    multiplier: 1000,
    modalLatest: 22,
    minLatest: 18,
    maxLatest: 26,
    modalPrev: 21,
  },
  // Mysuru
  {
    districtCanonical: "mysuru",
    slugHints: ["apmc-mysuru-bandipalya", "apmc-nanjangud", "apmc-hunsur"],
    cropName: "Banana",
    variety: "Yelakki",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 44,
    minLatest: 40,
    maxLatest: 48,
    modalPrev: 43,
  },
  {
    districtCanonical: "mysuru",
    slugHints: ["apmc-mysuru-bandipalya", "apmc-hunsur"],
    cropName: "Tomato",
    variety: "Nati",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 24,
    minLatest: 20,
    maxLatest: 28,
    modalPrev: 23,
  },
  {
    districtCanonical: "mysuru",
    slugHints: ["apmc-mysuru-bandipalya", "apmc-nanjangud"],
    cropName: "Ragi",
    variety: "Local",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 37,
    minLatest: 35,
    maxLatest: 39,
    modalPrev: 36.5,
  },
  // Hassan
  {
    districtCanonical: "hassan",
    slugHints: ["apmc-hassan", "apmc-arsikere", "apmc-channarayapatna"],
    cropName: "Potato",
    variety: "Local",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 26,
    minLatest: 22,
    maxLatest: 30,
    modalPrev: 25,
  },
  {
    districtCanonical: "hassan",
    slugHints: ["apmc-arsikere", "apmc-channarayapatna"],
    cropName: "Copra",
    variety: "Ball",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 285,
    minLatest: 270,
    maxLatest: 295,
    modalPrev: 282,
  },
  {
    districtCanonical: "hassan",
    slugHints: ["apmc-hassan", "apmc-sakaleshpura"],
    cropName: "Banana",
    variety: "Nendran",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 41,
    minLatest: 38,
    maxLatest: 45,
    modalPrev: 40,
  },
  // Bengaluru Urban & Rural
  {
    districtCanonical: "bengaluru urban",
    slugHints: ["apmc-yeshwanthpur", "apmc-binny-mill-kalasipalya", "apmc-dasanapura"],
    cropName: "Tomato",
    variety: "Hybrid",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 28,
    minLatest: 24,
    maxLatest: 32,
    modalPrev: 26,
  },
  {
    districtCanonical: "bengaluru urban",
    slugHints: ["apmc-yeshwanthpur", "apmc-dasanapura"],
    cropName: "Onion",
    variety: "Red",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 32,
    minLatest: 28,
    maxLatest: 36,
    modalPrev: 31,
  },
  {
    districtCanonical: "bengaluru urban",
    slugHints: ["apmc-yeshwanthpur", "apmc-kr-market"],
    cropName: "Banana",
    variety: "Yelakki",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 48,
    minLatest: 44,
    maxLatest: 52,
    modalPrev: 47,
  },
  {
    districtCanonical: "bengaluru rural",
    slugHints: ["apmc-doddaballapura", "apmc-chikkaballapura-devanahalli"],
    cropName: "Tomato",
    variety: "Local",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 26,
    minLatest: 22,
    maxLatest: 30,
    modalPrev: 25,
  },
  // Raichur
  {
    districtCanonical: "raichur",
    slugHints: ["apmc-raichur", "apmc-sindhanur", "apmc-manvi"],
    cropName: "Paddy",
    variety: "Sona Masoori",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 29,
    minLatest: 27,
    maxLatest: 31,
    modalPrev: 28.5,
  },
  {
    districtCanonical: "raichur",
    slugHints: ["apmc-raichur", "apmc-sindhanur"],
    cropName: "Maize",
    variety: "Hybrid",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 22,
    minLatest: 20,
    maxLatest: 24,
    modalPrev: 21.5,
  },
  // Ramanagara & Chikkamagaluru & Kolar
  {
    districtCanonical: "ramanagara",
    slugHints: ["apmc-ramanagara", "apmc-channapatna", "apmc-magadi"],
    cropName: "Banana",
    variety: "Yelakki",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 43,
    minLatest: 39,
    maxLatest: 47,
    modalPrev: 42,
  },
  {
    districtCanonical: "ramanagara",
    slugHints: ["apmc-channapatna", "apmc-kanakapura"],
    cropName: "Ragi",
    variety: "Local",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 35.5,
    minLatest: 33,
    maxLatest: 38,
    modalPrev: 35,
  },
  {
    districtCanonical: "kolar",
    slugHints: ["apmc-kolar", "apmc-chintamani"],
    cropName: "Tomato",
    variety: "Nati",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 25,
    minLatest: 21,
    maxLatest: 29,
    modalPrev: 24,
  },
  {
    districtCanonical: "chikkamagaluru",
    slugHints: ["apmc-kadur", "apmc-tarikere", "apmc-chikkamagaluru"],
    cropName: "Arecanut",
    variety: "Red",
    grade: "FAQ",
    unit: "INR/kg",
    originalUnit: "Rs/Quintal",
    multiplier: 100,
    modalLatest: 410,
    minLatest: 385,
    maxLatest: 430,
    modalPrev: 405,
  },
];

function isoDateDaysAgo(now: Date, days: number): string {
  const dt = new Date(now.getTime() - days * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

/**
 * Generates clearly labelled "DEMO DATA – NOT OFFICIAL" presentation fallback rows
 * ONLY for non-Tumakuru markets. Tumakuru district is strictly excluded.
 */
export function createNonTumakuruDemoMarketPrices(
  markets: Market[],
  now: Date = new Date(),
): MarketPrice[] {
  const latestDate = isoDateDaysAgo(now, 1);
  const prevDate = isoDateDaysAgo(now, 3);
  const nowIso = now.toISOString();

  const nonTumakuruMarkets = markets.filter(
    (m) => !m.is_demo && canonicalDistrict(m.district) !== "tumakuru",
  );
  const rows: MarketPrice[] = [];

  for (const tpl of NON_TUMAKURU_TEMPLATES) {
    const matchedMarkets = nonTumakuruMarkets.filter((m) => {
      if (canonicalDistrict(m.district) !== tpl.districtCanonical) return false;
      const slug = (m.slug ?? "").toLowerCase();
      return tpl.slugHints.some((hint) => slug.includes(hint) || m.id.toLowerCase().includes(hint));
    });
    const fallbackMarkets =
      matchedMarkets.length > 0
        ? matchedMarkets
        : nonTumakuruMarkets
            .filter((m) => canonicalDistrict(m.district) === tpl.districtCanonical)
            .slice(0, 2);

    for (const m of fallbackMarkets) {
      // Double-guard: never attach demo prices to any Tumakuru yard
      if (canonicalDistrict(m.district) === "tumakuru") continue;

      rows.push({
        id: `demo-sample-${m.id}-${tpl.cropName}-${latestDate}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
        market_id: m.id,
        crop_name: tpl.cropName,
        commodity: tpl.cropName,
        variety: tpl.variety,
        grade: tpl.grade,
        state: m.state,
        district: m.district,
        market_name: m.name,
        price_per_kg: tpl.modalLatest,
        modal_price_per_kg: tpl.modalLatest,
        min_price_per_kg: tpl.minLatest,
        max_price_per_kg: tpl.maxLatest,
        unit: tpl.unit,
        original_unit: tpl.originalUnit,
        original_min_price: Math.round(tpl.minLatest * tpl.multiplier),
        original_max_price: Math.round(tpl.maxLatest * tpl.multiplier),
        original_modal_price: Math.round(tpl.modalLatest * tpl.multiplier),
        raw_modal_quintal: tpl.multiplier === 100 ? Math.round(tpl.modalLatest * 100) : null,
        arrivals_qty: null,
        arrivals_unit: null,
        reporting_type: "demo_sample",
        price_date: latestDate,
        source: DEMO_NOT_OFFICIAL_SOURCE,
        dataset_id: DEMO_NOT_OFFICIAL_DATASET_ID,
        source_url: null,
        is_demo: true,
        last_updated_at: nowIso,
        created_at: nowIso,
      });

      rows.push({
        id: `demo-sample-${m.id}-${tpl.cropName}-${prevDate}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
        market_id: m.id,
        crop_name: tpl.cropName,
        commodity: tpl.cropName,
        variety: tpl.variety,
        grade: tpl.grade,
        state: m.state,
        district: m.district,
        market_name: m.name,
        price_per_kg: tpl.modalPrev,
        modal_price_per_kg: tpl.modalPrev,
        min_price_per_kg: Math.max(1, tpl.minLatest - 1),
        max_price_per_kg: Math.max(tpl.modalPrev, tpl.maxLatest - 1),
        unit: tpl.unit,
        original_unit: tpl.originalUnit,
        original_min_price: Math.round(Math.max(1, tpl.minLatest - 1) * tpl.multiplier),
        original_max_price: Math.round(Math.max(tpl.modalPrev, tpl.maxLatest - 1) * tpl.multiplier),
        original_modal_price: Math.round(tpl.modalPrev * tpl.multiplier),
        raw_modal_quintal: tpl.multiplier === 100 ? Math.round(tpl.modalPrev * 100) : null,
        arrivals_qty: null,
        arrivals_unit: null,
        reporting_type: "demo_sample",
        price_date: prevDate,
        source: DEMO_NOT_OFFICIAL_SOURCE,
        dataset_id: DEMO_NOT_OFFICIAL_DATASET_ID,
        source_url: null,
        is_demo: true,
        last_updated_at: nowIso,
        created_at: nowIso,
      });
    }
  }

  return rows;
}

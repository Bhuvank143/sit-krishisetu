import type {
  MarketExplanationRequest,
  MarketExplanationResponse,
  UtilizationPlan,
} from "@/lib/advisor.functions";
import type { Market } from "@/lib/data";
import { approxCoordsForPlace, haversineKm, type LatLng } from "@/lib/geo";
import type { PlaceInfo, RouteInfo } from "@/lib/maps.functions";
import { ROAD_FACTOR } from "@/lib/recommend";

export function demoGeocodePlace(query: string): {
  lat: number;
  lng: number;
  label: string;
  precision: "village" | "district" | "area";
} | null {
  const q = query.trim();
  if (!q) return null;
  const matched = approxCoordsForPlace(q);
  if (matched) {
    return {
      lat: matched.lat,
      lng: matched.lng,
      label: q,
      precision: matched.precision,
    };
  }
  // Return null if the place cannot be matched to a known Karnataka town/district
  // instead of silently fabricating Mandya coordinates.
  return null;
}

export function demoGetRoute(from: LatLng, to: LatLng): RouteInfo {
  const straight = haversineKm(from, to);
  const distanceKm = Math.max(1, Math.round(straight * ROAD_FACTOR * 10) / 10);
  const durationMin = Math.max(10, Math.round((distanceKm / 42) * 60));
  return { distanceKm, durationMin, polyline: "" };
}

export function demoGetMarketPlaceInfo(market: Market): PlaceInfo {
  return {
    rating: market.rating,
    reviewCount: market.rating_count ?? 0,
    address: market.address,
    phone: market.phone,
    website: market.website,
    hours: [
      "Monday–Saturday: 5:30 AM – 2:30 PM",
      "Sunday: 6:00 AM – 12:00 PM (Local Demo Hours)",
    ],
    photos: [],
  };
}

const CROP_PLANS: Array<{ match: string[]; plan: UtilizationPlan }> = [
  {
    match: ["banana", "yelakki"],
    plan: {
      summary: "Nearly every part of the banana plant—from surplus fruit to pseudostem and leaves—can generate secondary farm income.",
      parts: [
        {
          part: "Surplus & overripe fruit",
          uses: ["Sun-dried banana figs and powder", "Fermented banana vinegar or puree"],
          buyers: ["Local bakeries", "Baby food & snack processors", "FPO dehydration units"],
        },
        {
          part: "Banana leaves",
          uses: ["Cleaned dining leaf packs", "Biodegradable food wrapping sheets"],
          buyers: ["Wedding caterers", "Hotels & darshinis", "Temple kitchens"],
        },
        {
          part: "Pseudostem (central core & fiber)",
          uses: ["Fresh stem core for culinary use", "Natural fiber extraction for handicrafts and twine"],
          buyers: ["Vegetable wholesalers", "Coir & natural fiber cooperatives", "Eco-packaging makers"],
        },
        {
          part: "Peels & harvest residue",
          uses: ["Enriched vermicompost", "Silage blend for dairy cattle"],
          buyers: ["Nearby dairy farms", "Organic nursery suppliers"],
        },
      ],
      caution: "Sample demo guidance — confirm food-grade hygiene and local buyer uptake before investing in processing.",
    },
  },
  {
    match: ["tomato"],
    plan: {
      summary: "B-grade and bruised tomatoes can be diverted into shelf-stable pulps, purees, and dried products instead of post-harvest loss.",
      parts: [
        {
          part: "Grade B & soft ripe tomatoes",
          uses: ["Hot-break tomato puree and crushed pulp", "Sun-dried or solar-dried tomato flakes"],
          buyers: ["Commercial kitchens & hotels", "Sauce & pickle makers", "Spice & condiment packers"],
        },
        {
          part: "Tomato pomace (seeds & skin)",
          uses: ["Dried livestock feed supplement", "Compost booster mixed with farmyard manure"],
          buyers: ["Poultry & cattle feed mills", "Local organic farms"],
        },
        {
          part: "Pruned vines & crop residue",
          uses: ["Shredded mulch for moisture retention", "Bio-compost heap"],
          buyers: ["On-farm reuse", "Community compost units"],
        },
      ],
      caution: "Sample demo guidance — sort out spoiled or mold-affected fruit immediately before pulping or drying.",
    },
  },
  {
    match: ["coconut"],
    plan: {
      summary: "Tender and mature coconuts yield high-value coir, shell charcoal, and copra by-products alongside fresh water sales.",
      parts: [
        {
          part: "Husk (mesocarp)",
          uses: ["Cocopeat blocks for seedling nurseries", "Coir fiber for ropes and mats"],
          buyers: ["Horticulture nurseries", "Coir Board clusters", "Mattress & rope units"],
        },
        {
          part: "Coconut shell",
          uses: ["Shell charcoal and activated carbon feedstock", "Eco-friendly bowls and handicrafts"],
          buyers: ["Briquette & charcoal kilns", "Artisan craft collectives"],
        },
        {
          part: "Fronds & dry leaves",
          uses: ["Chipped organic mulch", "Thatched shade material for nurseries"],
          buyers: ["Plantation estates", "Local nursery growers"],
        },
      ],
      caution: "Sample demo guidance — check local transport cost for bulky husks before promising delivery.",
    },
  },
];

export function demoGetUtilizationPlan(crop: string, location: string): UtilizationPlan {
  const q = crop.trim().toLowerCase();
  const matched = CROP_PLANS.find((entry) => entry.match.some((m) => q.includes(m)));
  if (matched) return matched.plan;

  const regionNote = location ? ` around ${location}` : "";
  return {
    summary: `Every part of your ${crop} harvest${regionNote} can be sorted into primary sale, secondary food uses, and farm inputs.`,
    parts: [
      {
        part: "Grade B & undersized produce",
        uses: ["Sorted value packs for institutional kitchens", "Dehydrated or minimally processed batches"],
        buyers: ["Hostels & caterers", "Local food processors", "FPO collection centers"],
      },
      {
        part: "Peels, husks & trimmings",
        uses: ["Nutritious fodder supplement", "Rapid aerobic compost or vermicompost"],
        buyers: ["Local dairy cooperatives", "Horticulture nurseries"],
      },
      {
        part: "Stalks & post-harvest residue",
        uses: ["Chipped soil mulch", "Biomass briquette feedstock"],
        buyers: ["Biomass pellet units", "On-farm soil improvement"],
      },
    ],
    caution: "Sample demo guidance — verify local buyer specifications and storage requirements before bulk processing.",
  };
}

export function demoExplainTopMarkets(input: MarketExplanationRequest): MarketExplanationResponse {
  const explanations = input.markets.map((m, idx) => {
    const rankNote =
      idx === 0
        ? `Ranks #1 with the highest estimated net return of ₹${m.net.toLocaleString("en-IN")}.`
        : `Ranks #${idx + 1} with an estimated net return of ₹${m.net.toLocaleString("en-IN")}.`;
    const pricePart = `Recorded price of ₹${m.pricePerKg}/kg over ~${m.distanceKm} km (est. transport ₹${m.transport.toLocaleString("en-IN")}${m.fees > 0 ? `, market fee ₹${m.fees.toLocaleString("en-IN")}` : ", zero APMC fee"}).`;
    const demandPart =
      m.demandCount > 0
        ? ` ${m.demandCount} open buyer demand${m.demandCount > 1 ? "s" : ""} active in ${m.district}.`
        : "";
    return {
      marketId: m.marketId,
      reason: `${rankNote} ${pricePart}${demandPart}`,
    };
  });
  return { explanations, source: "deterministic" };
}

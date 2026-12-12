import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MarketDetailSheet } from "@/components/app/MarketDetailSheet";
import { normalizeAgmarknetRecords } from "@/lib/agmarknet.server";
import { normalizeCedaPriceRecords } from "@/lib/ceda-agmarknet.server";
import { parseOfficialMarketExport } from "@/lib/krama-importer";
import { parseVerifiedKramaTumakuruExports } from "@/lib/krama-tumakuru-dec2026";
import { parseVerifiedKramaNearbyDec2026Exports } from "@/lib/krama-nearby-dec2026";
import { parseOfficialAgmarknetCsv } from "@/lib/official-csv";
import { normalizeRemsTickerRecords } from "@/lib/rems-adapter.server";
import type { MarketPrice } from "@/lib/data";
import { demoGeocodePlace } from "@/lib/demo/fallbacks";
import {
  createNonTumakuruDemoMarketPrices,
  DEMO_NOT_OFFICIAL_SOURCE,
} from "@/lib/demo/non-tumakuru-demo-prices";
import {
  createIndicativePresentationPrices,
  INDICATIVE_ESTIMATE_SOURCE,
} from "@/lib/demo/indicative-prices";
import { createDemoSeed } from "@/lib/demo/seed";
import {
  addDemoImportLog,
  getCombinedDemoMarketPrices,
  getDemoImportLogs,
  getDemoMe,
  getDemoState,
  publishDemoCropListing,
  resetDemoState,
  setActiveDemoRole,
  setDemoOfficialPrices,
} from "@/lib/demo/store";
import { inferDistrictFromLocation, validateDistrictVillageConsistency } from "@/lib/districts";
import { KARNATAKA_MARKETS_CATALOGUE, matchKarnatakaMarket } from "@/lib/karnataka-markets";
import { clusterMarkers } from "@/lib/map-clustering";
import {
  filterOfficialPrices,
  getMarketCropPriceSummary,
  groupMarketPricesForDisplay,
} from "@/lib/price-service";
import {
  KARNATAKA_COMMODITIES,
  isPriceStale,
  parseAgmarknetDate,
  quintalToKg,
  selectReferencePrice,
  validateListingPrice,
} from "@/lib/pricing";
import { rankMarketsForCrop } from "@/lib/recommend";
import { matchVehiclesForMarket } from "@/lib/transport-match";

function makeOfficialPrice(overrides: Partial<MarketPrice> & { market_id: string; crop_name: string; modal_price_per_kg: number }): MarketPrice {
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  return {
    id: `ogd-${Math.random().toString(36).slice(2)}`,
    market_id: overrides.market_id,
    crop_name: overrides.crop_name,
    commodity: overrides.commodity ?? overrides.crop_name,
    variety: overrides.variety ?? "FAQ",
    grade: overrides.grade ?? "FAQ",
    state: "Karnataka",
    district: overrides.district ?? "Mandya",
    market_name: overrides.market_name ?? "APMC Main Yard, Mandya",
    price_per_kg: overrides.modal_price_per_kg,
    modal_price_per_kg: overrides.modal_price_per_kg,
    min_price_per_kg: overrides.min_price_per_kg ?? overrides.modal_price_per_kg - 3,
    max_price_per_kg: overrides.max_price_per_kg ?? overrides.modal_price_per_kg + 3,
    price_date: overrides.price_date ?? today,
    source: overrides.source ?? "AGMARKNET · data.gov.in",
    dataset_id: overrides.dataset_id ?? "9ef84268-d588-465a-a308-a864a43d0070",
    source_url:
      overrides.source_url ??
      "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
    unit: overrides.unit ?? "INR/kg",
    original_unit: overrides.original_unit ?? "Rs/Quintal",
    original_min_price: overrides.original_min_price ?? (overrides.modal_price_per_kg - 3) * 100,
    original_max_price: overrides.original_max_price ?? (overrides.modal_price_per_kg + 3) * 100,
    original_modal_price: overrides.original_modal_price ?? overrides.modal_price_per_kg * 100,
    raw_modal_quintal: overrides.raw_modal_quintal ?? overrides.modal_price_per_kg * 100,
    arrivals_qty: overrides.arrivals_qty ?? null,
    arrivals_unit: overrides.arrivals_unit ?? null,
    reporting_type: overrides.reporting_type ?? "official_api",
    is_demo: false,
    last_updated_at: now,
    created_at: now,
  };
}

describe("Individual Karnataka Market Catalogue", () => {
  it("contains all 9 official Tumakuru APMCs + Koratagere sub-yard and >=65 verified Karnataka yards", () => {
    expect(KARNATAKA_MARKETS_CATALOGUE.length).toBeGreaterThanOrEqual(65);
    const byDistrict = (d: string) =>
      KARNATAKA_MARKETS_CATALOGUE.filter((m) => m.district === d);

    expect(byDistrict("Tumakuru").length).toBeGreaterThanOrEqual(10);
    const tumakuruSlugs = new Set(byDistrict("Tumakuru").map((m) => m.slug));
    for (const reqSlug of [
      "apmc-tumakuru-batawadi",
      "apmc-tiptur",
      "apmc-gubbi",
      "apmc-turuvekere",
      "apmc-huliyar",
      "apmc-kunigal",
      "apmc-sira",
      "apmc-madhugiri",
      "apmc-pavagada",
    ]) {
      expect(tumakuruSlugs.has(reqSlug)).toBe(true);
    }
    expect(byDistrict("Mandya").length).toBeGreaterThanOrEqual(7);
    expect(byDistrict("Mysuru").length).toBeGreaterThanOrEqual(6);
    expect(byDistrict("Hassan").length).toBeGreaterThanOrEqual(7);
    expect(
      byDistrict("Bengaluru Urban").length + byDistrict("Bengaluru Rural").length,
    ).toBeGreaterThanOrEqual(8);

    const slugs = new Set<string>();
    for (const m of KARNATAKA_MARKETS_CATALOGUE) {
      expect(slugs.has(m.slug)).toBe(false);
      slugs.add(m.slug);
      expect(m.lat).toBeGreaterThan(11);
      expect(m.lat).toBeLessThan(19);
      expect(m.lng).toBeGreaterThan(73.5);
      expect(m.lng).toBeLessThan(79);
    }
  });

  it("matches official AGMARKNET market aliases to individual Karnataka yards", () => {
    expect(matchKarnatakaMarket("Tumkur", "Tumkur")?.slug).toBe("apmc-tumakuru-batawadi");
    expect(matchKarnatakaMarket("Tiptur", "Tumkur")?.slug).toBe("apmc-tiptur");
    expect(matchKarnatakaMarket("Huliyar", "Tumkur")?.slug).toBe("apmc-huliyar");
    expect(matchKarnatakaMarket("Bandipalya", "Mysore")?.slug).toBe("apmc-mysuru-bandipalya");
    expect(matchKarnatakaMarket("Bangalore", "Bangalore")?.slug).toBe("apmc-yeshwanthpur");
    expect(matchKarnatakaMarket("Hubli (Amargol)", "Dharwad")?.slug).toBe("apmc-hubballi-amargol");
    expect(matchKarnatakaMarket("Unknown Nonexistent Yard", "Mandya")).toBeNull();
  });
});

describe("Official AGMARKNET Price Conversion, Normalization & Freshness", () => {
  it("converts ₹/quintal to ₹/kg by dividing by 100 and rejects invalid values", () => {
    expect(quintalToKg(4000)).toBe(40);
    expect(quintalToKg("2450")).toBe(24.5);
    expect(quintalToKg(0)).toBeNull();
    expect(quintalToKg(-500)).toBeNull();
    expect(quintalToKg("NaN")).toBeNull();
  });

  it("parses DD/MM/YYYY and YYYY-MM-DD dates and detects stale prices (>7 days)", () => {
    expect(parseAgmarknetDate("12/12/2026")).toBe("2026-12-12");
    expect(parseAgmarknetDate("2026-12-10")).toBe("2026-12-10");
    expect(parseAgmarknetDate("31/02/2026")).toBeNull();

    const refNow = new Date("2026-12-12T10:00:00Z");
    expect(isPriceStale("2026-12-12", 7, refNow)).toBe(false);
    expect(isPriceStale("2026-12-05", 7, refNow)).toBe(false);
    expect(isPriceStale("2026-12-04", 7, refNow)).toBe(true);
    expect(isPriceStale(null, 7, refNow)).toBe(true);
  });

  it("normalizes AGMARKNET records, converts to ₹/kg, and deduplicates same-day entries", () => {
    const res = normalizeAgmarknetRecords([
      {
        state: "Karnataka",
        district: "Tumkur",
        market: "Tiptur",
        commodity: "Coconut",
        variety: "Dry",
        grade: "FAQ",
        arrival_date: "12/12/2026",
        min_price: "3200",
        max_price: "3800",
        modal_price: "3500",
      },
      {
        state: "Karnataka",
        district: "Tumkur",
        market: "Tiptur",
        commodity: "Coconut",
        variety: "Dry",
        grade: "FAQ",
        arrival_date: "12/12/2026",
        min_price: "3250",
        max_price: "3850",
        modal_price: "3550",
      },
      {
        state: "Maharashtra",
        district: "Pune",
        market: "Pune",
        commodity: "Onion",
        arrival_date: "12/12/2026",
        modal_price: "2500",
      },
    ]);

    expect(res.normalized).toHaveLength(1);
    expect(res.normalized[0]?.marketSlug).toBe("apmc-tiptur");
    expect(res.normalized[0]?.modalPricePerKg).toBe(35.5);
    expect(res.normalized[0]?.minPricePerKg).toBe(32.5);
    expect(res.normalized[0]?.maxPricePerKg).toBe(38.5);
    expect(res.normalized[0]?.priceDate).toBe("2026-12-12");
    expect(res.latestArrivalDate).toBe("2026-12-12");
  });
});

describe("Smart Farmer Listing Price Limit (Official AGMARKNET Only)", () => {
  afterEach(() => {
    resetDemoState();
  });

  it("never falls back to sample/demo prices and enforces modal + ₹1 suggested / + ₹2 max", () => {
    const seed = createDemoSeed();
    expect(seed.marketPrices).toHaveLength(0);

    const demoRecord = {
      ...makeOfficialPrice({ market_id: "demo-mkt-001", crop_name: "Banana", modal_price_per_kg: 40 }),
      is_demo: true,
    };
    const rejectedDemo = selectReferencePrice({
      markets: seed.markets,
      prices: [demoRecord],
      cropName: "Banana",
      district: "Mandya",
    });
    expect(rejectedDemo.available).toBe(false);

    const officialPrice = makeOfficialPrice({
      market_id: "demo-mkt-001",
      crop_name: "Banana",
      modal_price_per_kg: 40,
      min_price_per_kg: 37,
      max_price_per_kg: 43,
    });

    const lookup = selectReferencePrice({
      markets: seed.markets,
      prices: [officialPrice],
      cropName: "Banana",
      district: "Mandya",
    });

    expect(lookup.available).toBe(true);
    if (!lookup.available) return;
    expect(lookup.reference.price_per_kg).toBe(40);
    expect(lookup.reference.suggested_price_per_kg).toBe(41);
    expect(lookup.reference.max_permitted_price_per_kg).toBe(42);
    expect(lookup.reference.is_demo).toBe(false);

    expect(validateListingPrice(41, lookup).valid).toBe(true);
    expect(validateListingPrice(42, lookup).valid).toBe(true);
    expect(validateListingPrice(42.5, lookup).valid).toBe(false);
    expect(validateListingPrice(45, lookup).valid).toBe(false);
  });

  it("blocks listing when official reference price is stale or missing", () => {
    const seed = createDemoSeed();
    const stalePrice = makeOfficialPrice({
      market_id: "demo-mkt-001",
      crop_name: "Banana",
      modal_price_per_kg: 40,
      price_date: "2026-01-01",
    });

    const staleLookup = selectReferencePrice({
      markets: seed.markets,
      prices: [stalePrice],
      cropName: "Banana",
      district: "Mandya",
      now: new Date("2026-12-12T10:00:00Z"),
    });
    expect(staleLookup.available).toBe(false);
    if (!staleLookup.available) {
      expect(staleLookup.reason).toBe("stale");
    }
    expect(validateListingPrice(41, staleLookup).valid).toBe(false);

    // Without synced official prices, publishing is blocked
    expect(() =>
      publishDemoCropListing(
        {
          id: "missing-ref-crop",
          name: "Banana",
          quantity_kg: 100,
          price_per_kg: 41,
          quality: "Grade A",
          location: "Mandya",
          district: "Mandya",
          available_from: "2026-12-15",
          harvest_date: "",
          lat: 12.52,
          lng: 76.87,
          location_precision: "district",
        },
        [],
      ),
    ).toThrow(/No official AGMARKNET price reported/i);

    // Once official AGMARKNET prices are synced, > modal + 2 is blocked and <= modal + 2 succeeds
    setDemoOfficialPrices([
      {
        marketSlug: "apmc-mandya",
        marketName: "APMC Main Yard, Mandya",
        state: "Karnataka",
        district: "Mandya",
        cropName: "Banana",
        commodity: "Banana",
        variety: "Yelakki",
        grade: "FAQ",
        minPricePerKg: 37,
        maxPricePerKg: 43,
        modalPricePerKg: 40,
        unit: "INR/kg",
        originalUnit: "Rs/Quintal",
        originalMinPrice: 3700,
        originalMaxPrice: 4300,
        originalModalPrice: 4000,
        reportingType: "official_api",
        priceDate: new Date().toISOString().slice(0, 10),
        datasetId: "9ef84268-d588-465a-a308-a864a43d0070",
        sourceUrl: "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
        source: "AGMARKNET · data.gov.in",
      },
    ]);

    expect(() =>
      publishDemoCropListing(
        {
          id: "bad-price-crop",
          name: "Banana",
          quantity_kg: 500,
          price_per_kg: 45,
          quality: "Grade A",
          location: "Mandya",
          district: "Mandya",
          available_from: "2026-12-15",
          harvest_date: "",
          lat: 12.52,
          lng: 76.87,
          location_precision: "district",
        },
        [],
      ),
    ).toThrow(/exceeds the maximum permitted/i);

    publishDemoCropListing(
      {
        id: "valid-capped-crop",
        name: "Banana",
        quantity_kg: 500,
        price_per_kg: 42,
        quality: "Grade A",
        location: "Mandya",
        district: "Mandya",
        available_from: "2026-12-15",
        harvest_date: "",
        lat: 12.52,
        lng: 76.87,
        location_precision: "district",
      },
      [],
    );
    const saved = getDemoState().crops.find((c) => c.id === "valid-capped-crop");
    expect(saved?.reference_price_per_kg).toBe(40);
    expect(saved?.reference_max_price_per_kg).toBe(42);
    expect(saved?.reference_market_name).toBe("APMC Main Yard, Mandya");
    expect(saved?.reference_is_demo).toBe(false);
  });
});

describe("Map Clustering & Official Recommendation Filtering", () => {
  it("clusters nearby markets when zoomed out and separates them when zoomed in", () => {
    const tumakuru = KARNATAKA_MARKETS_CATALOGUE.filter((m) => m.district === "Tumakuru").map(
      (m) => ({ id: m.slug, lat: m.lat, lng: m.lng }),
    );
    const zoomedOut = clusterMarkers(tumakuru, 8);
    const zoomedIn = clusterMarkers(tumakuru, 11);

    expect(zoomedOut.some((c) => c.isCluster)).toBe(true);
    expect(zoomedOut.length).toBeLessThan(tumakuru.length);
    expect(zoomedIn).toHaveLength(tumakuru.length);
    expect(zoomedIn.every((c) => !c.isCluster)).toBe(true);
  });

  it("never ranks markets using demo/sample prices", () => {
    const seed = createDemoSeed();
    const demoOnly = {
      ...makeOfficialPrice({ market_id: "demo-mkt-001", crop_name: "Banana", modal_price_per_kg: 40 }),
      is_demo: true,
    };
    const ranked = rankMarketsForCrop({
      markets: seed.markets,
      prices: [demoOnly],
      demands: seed.demands,
      vehicles: seed.vehicles,
      cropName: "Banana",
      quantityKg: 1000,
      origin: { lat: 12.58, lng: 77.04 },
    });
    expect(ranked).toHaveLength(0);
  });
});

describe("Unified Official Price Service & Strict Crop Filtering", () => {
  afterEach(() => {
    resetDemoState();
    vi.unstubAllEnvs();
  });

  it("shows ONLY the selected official commodity prices and never unrelated crops or demo records", () => {
    const mandyaPrices: MarketPrice[] = [
      makeOfficialPrice({ market_id: "demo-mkt-001", crop_name: "Banana", variety: "Yelakki", modal_price_per_kg: 40 }),
      makeOfficialPrice({ market_id: "demo-mkt-001", crop_name: "Tomato", variety: "Nati", modal_price_per_kg: 24 }),
      makeOfficialPrice({ market_id: "demo-mkt-001", crop_name: "Ragi", variety: "Local", modal_price_per_kg: 37 }),
      {
        ...makeOfficialPrice({ market_id: "demo-mkt-001", crop_name: "Potato", modal_price_per_kg: 25 }),
        is_demo: true,
      },
    ];

    const bananaOnly = groupMarketPricesForDisplay(mandyaPrices, "Banana");
    expect(bananaOnly).toHaveLength(1);
    expect(bananaOnly[0]?.latest.crop_name).toBe("Banana");

    // Demo-flagged Potato record must be excluded
    const potatoOnly = groupMarketPricesForDisplay(mandyaPrices, "Potato");
    expect(potatoOnly).toHaveLength(0);

    const summaryBanana = getMarketCropPriceSummary(mandyaPrices, "demo-mkt-001", "Banana");
    expect(summaryBanana.latest?.crop_name).toBe("Banana");
    expect(summaryBanana.isRecent).toBe(true);

    const summaryPotato = getMarketCropPriceSummary(mandyaPrices, "demo-mkt-001", "Potato");
    expect(summaryPotato.latest).toBeNull();
  });

  it("stores official AGMARKNET records in demo state independently without sample prices", () => {
    const today = new Date().toISOString().slice(0, 10);

    setDemoOfficialPrices([
      {
        marketSlug: "apmc-tiptur",
        marketName: "APMC Yard, Tiptur",
        state: "Karnataka",
        district: "Tumakuru",
        cropName: "Coconut",
        commodity: "Coconut",
        variety: "Ball Copra",
        grade: "FAQ",
        minPricePerKg: 35,
        maxPricePerKg: 42,
        modalPricePerKg: 39,
        unit: "INR/kg",
        originalUnit: "Rs/Quintal",
        originalMinPrice: 3500,
        originalMaxPrice: 4200,
        originalModalPrice: 3900,
        reportingType: "official_api",
        priceDate: today,
        datasetId: "9ef84268-d588-465a-a308-a864a43d0070",
        sourceUrl: "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
        source: "AGMARKNET · data.gov.in",
      },
    ]);

    const combined = getCombinedDemoMarketPrices();
    expect(combined).toHaveLength(1);
    expect(filterOfficialPrices(combined)).toHaveLength(1);
    const tipturSummary = getMarketCropPriceSummary(combined, "apmc-tiptur", "Coconut");
    expect(tipturSummary.latest?.is_demo).toBe(false);
    expect(tipturSummary.latest?.source).toContain("AGMARKNET");
    expect(tipturSummary.latest?.modal_price_per_kg).toBe(39);
  });

  it("renders MarketDetailSheet with cover photo, selected official crop price only, and transport matches", () => {
    vi.stubEnv("VITE_LOCAL_DEMO", "true");
    const seed = createDemoSeed();
    const mandya = seed.markets.find((m) => m.id === "demo-mkt-001")!;
    const mandyaPrices: MarketPrice[] = [
      makeOfficialPrice({ market_id: mandya.id, crop_name: "Banana", variety: "Yelakki", modal_price_per_kg: 40 }),
      makeOfficialPrice({ market_id: mandya.id, crop_name: "Tomato", variety: "Nati", modal_price_per_kg: 24 }),
      makeOfficialPrice({ market_id: mandya.id, crop_name: "Ragi", variety: "Local", modal_price_per_kg: 37 }),
    ];
    const matched = matchVehiclesForMarket({
      vehicles: seed.vehicles,
      profiles: seed.profiles,
      origin: { lat: 12.58, lng: 77.04 },
      market: mandya,
      quantityKg: 1000,
    });

    render(
      <MarketDetailSheet
        market={mandya}
        prices={mandyaPrices}
        activeCrop="Banana"
        quantityKg={1000}
        demands={seed.demands}
        matchedVehicles={matched}
        route={{ distanceKm: 18.5, durationMin: 27, polyline: "" }}
        routeLoading={false}
        straightDistanceKm={14}
        placeInfo={null}
        placeLoading={false}
        placeError={null}
        onLoadPlaceInfo={() => {}}
        onSelectForTransport={() => {}}
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByText(mandya.name)).toBeInTheDocument();
    expect(screen.getByText(/Banana Market Price/i)).toBeInTheDocument();
    expect(screen.getByText(/Modal ₹40\/kg/)).toBeInTheDocument();
    expect(screen.getByText(/OFFICIAL AGMARKNET/)).toBeInTheDocument();
    expect(screen.getByText(/Matching Transport/i)).toBeInTheDocument();
    // Unrelated Tomato / Ragi price rows must NOT appear when Banana is selected
    expect(screen.queryByText(/Modal ₹24\/kg/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Modal ₹37\/kg/)).not.toBeInTheDocument();
  });
});

describe("Crop Listing Location Consistency", () => {
  it("detects district/village mismatches and resolves Raichur coordinates accurately", () => {
    expect(inferDistrictFromLocation("Mandya")).toBe("Mandya");
    expect(inferDistrictFromLocation("Tiptur")).toBe("Tumakuru");
    expect(inferDistrictFromLocation("Raichur")).toBe("Raichur");

    const mismatch = validateDistrictVillageConsistency("Raichur", "Mandya");
    expect(mismatch.valid).toBe(false);

    const validRaichur = validateDistrictVillageConsistency("Raichur", "Sindhanur");
    expect(validRaichur.valid).toBe(true);

    const raichurGeo = demoGeocodePlace("Raichur, Karnataka");
    expect(raichurGeo).not.toBeNull();
    expect(raichurGeo!.lat).toBeGreaterThan(15.5);
    expect(raichurGeo!.lng).toBeGreaterThan(77.0);
  });
});

describe("Multi-Source Historical Pricing, Provenance & Conflict Handling", () => {
  afterEach(() => {
    resetDemoState();
  });

  it("normalizes variety-wise OGD 35985678 records with capitalized keys across multiple dates", () => {
    const res = normalizeAgmarknetRecords(
      [
        {
          State: "Karnataka",
          District: "Tumkur",
          Market: "Gubbi",
          Commodity: "Arecanut(Betelnut/Supari)",
          Variety: "Rashi",
          Grade: "FAQ",
          Arrival_Date: "10/12/2026",
          Min_Price: "42000",
          Max_Price: "48500",
          Modal_Price: "46000",
        },
        {
          State: "Karnataka",
          District: "Tumkur",
          Market: "Gubbi",
          Commodity: "Arecanut(Betelnut/Supari)",
          Variety: "Rashi",
          Grade: "FAQ",
          Arrival_Date: "08/12/2026",
          Min_Price: "41000",
          Max_Price: "47500",
          Modal_Price: "45000",
        },
      ],
      {
        datasetId: "35985678-0d79-46b4-9ed6-6f13308a1d24",
        sourceUrl: "https://data.gov.in/catalog/variety-wise-daily-market-prices-data-commodity",
        source: "AGMARKNET Variety-wise · data.gov.in",
      },
    );

    expect(res.normalized).toHaveLength(2);
    expect(res.normalized[0]?.cropName).toBe("Arecanut");
    expect(res.normalized[0]?.marketSlug).toBe("apmc-gubbi");
    expect(res.normalized.map((r) => r.priceDate).sort()).toEqual(["2026-12-08", "2026-12-10"]);
    expect(res.normalized.find((r) => r.priceDate === "2026-12-10")?.modalPricePerKg).toBe(460);
    expect(res.normalized[0]?.datasetId).toBe("35985678-0d79-46b4-9ed6-6f13308a1d24");
  });

  it("normalizes CEDA v1 records for Tumakuru commodities across Tumakuru, Gubbi, Sira, Tiptur & Madhugiri", () => {
    const marketNameById = new Map<number, string>([
      [101, "Tumkur"],
      [102, "Gubbi"],
      [103, "Sira"],
      [104, "Tiptur"],
      [105, "Madhugiri"],
    ]);

    const res = normalizeCedaPriceRecords({
      rows: [
        { date: "2026-12-10", commodity_id: 1, census_state_id: 29, census_district_id: 571, market_id: 104, min_price: 2900, max_price: 3300, modal_price: 3100 },
        { date: "2026-12-09", commodity_id: 1, census_state_id: 29, census_district_id: 571, market_id: 104, min_price: 2850, max_price: 3250, modal_price: 3050 },
        { date: "2026-12-10", commodity_id: 1, census_state_id: 29, census_district_id: 571, market_id: 102, min_price: 2950, max_price: 3200, modal_price: 3080 },
        { date: "2026-12-10", commodity_id: 1, census_state_id: 29, census_district_id: 571, market_id: 103, min_price: 2800, max_price: 3100, modal_price: 2950 },
        { date: "2026-12-10", commodity_id: 1, census_state_id: 29, census_district_id: 571, market_id: 105, min_price: 2750, max_price: 3050, modal_price: 2900 },
        { date: "2026-12-10", commodity_id: 1, census_state_id: 29, census_district_id: 571, market_id: 101, min_price: 3000, max_price: 3400, modal_price: 3200 },
      ],
      commodityName: "Copra",
      districtName: "Tumakuru",
      marketNameById,
    });

    expect(res.normalized).toHaveLength(6);
    const slugs = new Set(res.normalized.map((r) => r.marketSlug));
    expect(slugs).toEqual(
      new Set(["apmc-tumakuru-batawadi", "apmc-gubbi", "apmc-sira", "apmc-tiptur", "apmc-madhugiri"]),
    );
    const tipturLatest = res.normalized.find((r) => r.marketSlug === "apmc-tiptur" && r.priceDate === "2026-12-10");
    expect(tipturLatest?.modalPricePerKg).toBe(31);
    expect(tipturLatest?.source).toContain("CEDA");
  });

  it("parses permitted official AGMARKNET CSV downloads with multi-date rows", () => {
    const csv = [
      "State,District,Market,Commodity,Variety,Grade,Arrival_Date,Min_Price,Max_Price,Modal_Price",
      "Karnataka,Tumkur,Tiptur,Coconut,Dry,FAQ,10/12/2026,2800,3400,3150",
      "Karnataka,Tumkur,Tiptur,Coconut,Dry,FAQ,07/12/2026,2700,3300,3000",
      "Karnataka,Tumkur,Tumkur,Ragi (Finger Millet),Local,FAQ,09/12/2026,3400,3900,3650",
    ].join("\n");

    const parsed = parseOfficialAgmarknetCsv(csv);
    expect(parsed.records).toHaveLength(3);
    expect(parsed.latestArrivalDate).toBe("2026-12-10");
    expect(parsed.records.find((r) => r.cropName === "Ragi")?.marketSlug).toBe("apmc-tumakuru-batawadi");
    expect(parsed.records.find((r) => r.priceDate === "2026-12-07")?.modalPricePerKg).toBe(30);
  });

  it("preserves historical reporting dates when saving official prices and surfaces source conflicts without silent merge", () => {
    const tiptur = createDemoSeed().markets.find((m) => m.slug === "apmc-tiptur")!;
    const agDay1 = {
      marketSlug: "apmc-tiptur",
      marketName: tiptur.name,
      state: "Karnataka",
      district: "Tumakuru",
      cropName: "Coconut",
      commodity: "Coconut",
      variety: "Dry",
      grade: "FAQ",
      minPricePerKg: 29,
      maxPricePerKg: 33,
      modalPricePerKg: 31,
      unit: "INR/kg" as const,
      originalUnit: "Rs/Quintal",
      originalMinPrice: 2900,
      originalMaxPrice: 3300,
      originalModalPrice: 3100,
      rawModalQuintal: 3100,
      arrivalsQty: null,
      arrivalsUnit: null,
      reportingType: "official_api" as const,
      priceDate: "2026-12-08",
      datasetId: "9ef84268-d588-465a-a308-a864a43d0070",
      sourceUrl:
        "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
      source: "AGMARKNET · data.gov.in",
    };
    const agDay2 = {
      ...agDay1,
      modalPricePerKg: 33,
      rawModalQuintal: 3300,
      originalModalPrice: 3300,
      priceDate: "2026-12-10",
    };
    const cedaDay2Conflict = {
      ...agDay2,
      modalPricePerKg: 30,
      rawModalQuintal: 3000,
      originalModalPrice: 3000,
      datasetId: "ceda-agmarknet-v1",
      sourceUrl: "https://api.ceda.ashoka.edu.in/documentation/",
      source: "CEDA AGMARKNET · Ashoka University",
    };

    // Save older batch first, then newer batch: older date must NOT be overwritten
    setDemoOfficialPrices([agDay1]);
    setDemoOfficialPrices([agDay2, cedaDay2Conflict]);

    const stored = getCombinedDemoMarketPrices().filter((p) => p.market_id === tiptur.id);
    expect(stored).toHaveLength(3);

    const summary = getMarketCropPriceSummary(stored, tiptur.id, "Coconut");
    expect(summary.latest?.modal_price_per_kg).toBe(33);
    expect(summary.latest?.source).toBe("AGMARKNET · data.gov.in");
    expect(summary.previousReports).toHaveLength(1);
    expect(summary.previousReports[0]?.price_date).toBe("2026-12-08");
    expect(summary.conflicts).toHaveLength(1);
    expect(summary.conflicts[0]?.entries.map((e) => e.modalPricePerKg)).toEqual([33, 30]);

    const grouped = groupMarketPricesForDisplay(stored, "Coconut");
    expect(grouped).toHaveLength(1);
    expect(grouped[0]?.previousReports[0]?.modal_price_per_kg).toBe(31);
    expect(grouped[0]?.conflicts).toHaveLength(1);
  });

  it("parses and validates real KRAMA DateWiseReport HTML-table .xls exports preserving original units and >=2 reporting dates", () => {
    const kramaCopraXls = `
      <html><body>
      <table><tr><td><b>Commodity : COPRA</b></td></tr></table>
      <table>
        <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
        <tr><td>TIPTUR</td><td>10/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>2560</td><td>Quintal</td><td>28000</td><td>30500</td><td>29718</td><td>Tumakuru</td></tr>
        <tr><td>TIPTUR</td><td>07/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>1368</td><td>Quintal</td><td>28000</td><td>31000</td><td>30600</td><td>Tumakuru</td></tr>
        <tr><td>SIRA</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>10</td><td>Quintal</td><td>10700</td><td>10700</td><td>10700</td><td>Tumakuru</td></tr>
        <tr><td>UNKNOWN_YARD</td><td>10/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>5</td><td>Quintal</td><td>20000</td><td>21000</td><td>20500</td><td>Tumakuru</td></tr>
        <tr><td>GUBBI</td><td>10/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>0</td><td>Quintal</td><td>0</td><td>0</td><td>0</td><td>Tumakuru</td></tr>
      </table>
      </body></html>
    `;

    const copraParsed = parseOfficialMarketExport(kramaCopraXls, {
      sourceKind: "krama_export",
      now: new Date("2026-12-12T10:00:00Z"),
    });
    expect(copraParsed.format).toBe("krama_html_xls");
    expect(copraParsed.validRecords).toHaveLength(3);
    expect(copraParsed.rejectedRows).toHaveLength(2);
    expect(copraParsed.distinctDates).toEqual(["2026-12-10", "2026-12-07"]);

    const tipturDec10 = copraParsed.validRecords.find(
      (r) => r.marketSlug === "apmc-tiptur" && r.priceDate === "2026-12-10",
    )!;
    expect(tipturDec10.unit).toBe("INR/kg");
    expect(tipturDec10.modalPricePerKg).toBe(297.18);
    expect(tipturDec10.originalUnit).toBe("Quintal");
    expect(tipturDec10.originalModalPrice).toBe(29718);
    expect(tipturDec10.arrivalsQty).toBe(2560);
    expect(tipturDec10.reportingType).toBe("official_export");

    // Verify Coconut (Per 1000) from KRAMA Sira divides by 1000 (INR/piece), NEVER by 100
    const kramaCoconutXls = `
      <table>
        <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
        <tr><td>SIRA</td><td>08/12/2026</td><td>MEDIUM</td><td>AVERAGE</td><td>5679</td><td>Numbers</td><td>23906</td><td>23906</td><td>23906</td><td>Tumakuru</td></tr>
        <tr><td>SIRA</td><td>07/12/2026</td><td>MEDIUM</td><td>AVERAGE</td><td>7000</td><td>Numbers</td><td>25000</td><td>28000</td><td>26286</td><td>Tumakuru</td></tr>
      </table>
    `;
    const coconutParsed = parseOfficialMarketExport(kramaCoconutXls, {
      sourceKind: "krama_export",
      commodityHint: "Coconut (Per 1000)",
      now: new Date("2026-12-12T10:00:00Z"),
    });
    expect(coconutParsed.validRecords).toHaveLength(2);
    const siraDec08 = coconutParsed.validRecords.find((r) => r.priceDate === "2026-12-08")!;
    expect(siraDec08.cropName).toBe("Coconut");
    expect(siraDec08.unit).toBe("INR/piece");
    expect(siraDec08.modalPricePerKg).toBe(23.91);
    expect(siraDec08.originalUnit).toBe("Rs/1000 Numbers");
    expect(siraDec08.originalModalPrice).toBe(23906);
    expect(siraDec08.arrivalsQty).toBe(5679);
  });

  it("normalizes ReMS per-piece Coconut and per-quintal Ragi while rejecting unsold zero-modal lots", () => {
    const res = normalizeRemsTickerRecords([
      {
        marketCode: "TMKR",
        marketName: "Tumkur",
        district: "Tumakuru",
        commodity: "COCONUT",
        uom: "PIECES",
        totalArrival: 26600,
        sold: 26600,
        minPrice: 15,
        maxPrice: 32,
        modelPrice: 25,
        date: "12-Dec-2026",
      },
      {
        marketCode: "TMKR",
        marketName: "Tumkur",
        district: "Tumakuru",
        commodity: "RAGI",
        uom: "QUINTAL",
        totalArrival: 410,
        sold: 410,
        minPrice: 3100,
        maxPrice: 3800,
        modelPrice: 3544,
        date: "12-Dec-2026",
      },
      {
        marketCode: "TPTR",
        marketName: "Tiptur",
        district: "Tumakuru",
        commodity: "COPRA",
        uom: "QUINTAL",
        totalArrival: 25,
        sold: 0,
        minPrice: 0,
        maxPrice: 0,
        modelPrice: 0,
        date: "12-Dec-2026",
      },
    ]);

    expect(res.normalized).toHaveLength(2);
    expect(res.rejected).toHaveLength(1);
    expect(res.rejected[0]?.reason).toContain("Unsold lot");

    const tmkrCoconut = res.normalized.find((r) => r.cropName === "Coconut")!;
    expect(tmkrCoconut.marketSlug).toBe("apmc-tumakuru-batawadi");
    expect(tmkrCoconut.unit).toBe("INR/piece");
    expect(tmkrCoconut.modalPricePerKg).toBe(25);
    expect(tmkrCoconut.originalUnit).toBe("PIECES");
    expect(tmkrCoconut.originalModalPrice).toBe(25);
    expect(tmkrCoconut.priceDate).toBe("2026-12-12");

    const tmkrRagi = res.normalized.find((r) => r.cropName === "Ragi")!;
    expect(tmkrRagi.unit).toBe("INR/kg");
    expect(tmkrRagi.modalPricePerKg).toBe(35.44);
    expect(tmkrRagi.originalUnit).toBe("QUINTAL");
  });

  it("connects KRAMA imported Tumakuru records to recommendations and admin audit logs without touching farmer/buyer roles", () => {
    const admin = setActiveDemoRole("admin");
    expect(admin?.role).toBe("admin");
    expect(getDemoMe()?.role).toBe("admin");

    const kramaGubbiRagi = parseOfficialMarketExport(
      [
        "Market,Date,Variety,Grade,Arrivals,Unit,Min,Max,Modal,District",
        "GUBBI,10/12/2026,LOCAL,MEDIUM,8,Quintal,3500,4000,3500,Tumakuru",
        "GUBBI,09/12/2026,LOCAL,MEDIUM,12,Quintal,3500,4200,3800,Tumakuru",
        "SIRA,09/12/2026,LOCAL,AVERAGE,12,Quintal,3750,3750,3750,Tumakuru",
      ].join("\n"),
      {
        sourceKind: "krama_export",
        commodityHint: "Ragi",
        now: new Date("2026-12-12T10:00:00Z"),
      },
    );

    const saved = setDemoOfficialPrices(kramaGubbiRagi.validRecords);
    expect(saved).toHaveLength(3);

    addDemoImportLog({
      imported_by: admin!.userId,
      source: "KRAMA · Dept. of Agricultural Marketing, GoK",
      dataset_id: "krama-gok-datewise-export",
      filename: "DateWiseReport_Ragi_12_12_2026.xls",
      reporting_type: "official_export",
      records_total: 3,
      records_valid: 3,
      records_rejected: 0,
      rejected_reasons: [],
      latest_reporting_date: "2026-12-10",
    });
    expect(getDemoImportLogs()).toHaveLength(1);

    const seed = createDemoSeed();
    const combined = getCombinedDemoMarketPrices();
    const ranked = rankMarketsForCrop({
      markets: seed.markets,
      prices: combined,
      demands: seed.demands,
      vehicles: seed.vehicles,
      cropName: "Ragi",
      quantityKg: 1000,
      origin: { lat: 13.34, lng: 77.1 },
      now: new Date("2026-12-12T10:00:00Z"),
    });
    expect(ranked.length).toBe(2);
    expect(ranked[0]?.reportingType).toBe("official_export");
    expect(ranked[0]?.priceUnit).toBe("INR/kg");
    expect(ranked[0]?.arrivalsQty).toBeGreaterThan(0);

    // Farmer reference price works from imported KRAMA official export
    const refLookup = selectReferencePrice({
      markets: seed.markets,
      prices: combined,
      cropName: "Ragi",
      district: "Tumakuru",
      now: new Date("2026-12-12T10:00:00Z"),
    });
    expect(refLookup.available).toBe(true);
    if (refLookup.available) {
      expect(refLookup.reference.price_per_kg).toBe(35);
      expect(refLookup.reference.max_permitted_price_per_kg).toBe(37);
      expect(refLookup.reference.reporting_type).toBe("official_export");
    }
  });

  it("validates the complete verified Tumakuru Dec 2026 KRAMA bundle, keeping varieties & Coconut units exact", () => {
    const bundle = parseVerifiedKramaTumakuruExports(new Date("2026-12-12T10:00:00Z"));
    expect(bundle.rejectedCount).toBe(0);
    expect(bundle.records).toHaveLength(40);
    expect(bundle.latestReportingDate).toBe("2026-12-11");

    const saved = setDemoOfficialPrices(bundle.records);
    expect(saved).toHaveLength(40);

    const seed = createDemoSeed();
    const tipturId = seed.markets.find((m) => m.slug === "apmc-tiptur")!.id;
    const siraId = seed.markets.find((m) => m.slug === "apmc-sira")!.id;
    const gubbiId = seed.markets.find((m) => m.slug === "apmc-gubbi")!.id;
    const stored = getCombinedDemoMarketPrices();

    // Same-variety history: Tiptur Copra COPRA latest 10/12 (₹297.18/kg) -> prev 07/12 COPRA (₹306/kg), not 09/12 OTHER
    const tipturCopra = getMarketCropPriceSummary(stored, tipturId, "Copra");
    expect(tipturCopra.latest?.modal_price_per_kg).toBe(297.18);
    expect(tipturCopra.latest?.variety).toBe("COPRA");
    expect(tipturCopra.latest?.price_date).toBe("2026-12-10");
    expect(tipturCopra.previousReports[0]?.variety).toBe("COPRA");
    expect(tipturCopra.previousReports[0]?.price_date).toBe("2026-12-07");
    expect(tipturCopra.previousReports[0]?.modal_price_per_kg).toBe(306);

    // Coconut units separated: Sira INR/piece ₹23.91, Gubbi INR/piece ₹2.50 (both ÷ 1000, never ÷ 100)
    const siraCoconut = getMarketCropPriceSummary(stored, siraId, "Coconut");
    expect(siraCoconut.latest?.unit).toBe("INR/piece");
    expect(siraCoconut.latest?.modal_price_per_kg).toBe(23.91);
    const gubbiCoconut = getMarketCropPriceSummary(stored, gubbiId, "Coconut");
    expect(gubbiCoconut.latest?.unit).toBe("INR/piece");
    expect(gubbiCoconut.latest?.modal_price_per_kg).toBe(2.5);

    // Top 3 recommendations for Copra in Tumakuru rank real KRAMA markets deterministically
    const rankedCopra = rankMarketsForCrop({
      markets: seed.markets,
      prices: stored,
      demands: seed.demands,
      vehicles: seed.vehicles,
      cropName: "Copra",
      quantityKg: 1000,
      origin: { lat: 13.34, lng: 77.1 },
      now: new Date("2026-12-12T10:00:00Z"),
    });
    expect(rankedCopra.length).toBe(3);
    expect(rankedCopra[0]?.market.slug).toBe("apmc-tiptur");
    expect(rankedCopra[0]?.pricePerKg).toBe(297.18);
  });

  it("verifies all 10 required Tumakuru market/crop rows, Coconut per-piece rules, and strict Tumakuru vs non-Tumakuru demo separation", () => {
    const bundle = parseVerifiedKramaTumakuruExports(new Date("2026-12-12T10:00:00Z"));
    setDemoOfficialPrices(bundle.records);
    const seed = createDemoSeed();
    const bySlug = (slug: string) => seed.markets.find((m) => m.slug === slug)!;
    const official = getCombinedDemoMarketPrices();
    const demoOther = createNonTumakuruDemoMarketPrices(seed.markets, new Date("2026-12-12T10:00:00Z"));

    // Non-Tumakuru demo fallback NEVER contains any Tumakuru yard and carries DEMO DATA – NOT OFFICIAL
    expect(demoOther.length).toBeGreaterThan(0);
    expect(demoOther.every((p) => p.is_demo && p.source === DEMO_NOT_OFFICIAL_SOURCE)).toBe(true);
    expect(demoOther.some((p) => p.district?.toLowerCase().includes("tumakuru"))).toBe(false);

    const combined = [...official, ...demoOther];
    const now = new Date("2026-12-12T10:00:00Z");

    // 1-3: Copra across Tiptur, Madhugiri, Sira
    const madhugiriCopra = getMarketCropPriceSummary(combined, bySlug("apmc-madhugiri").id, "Copra", {
      now,
      includeDemoFallback: true,
      marketDistrict: "Tumakuru",
    });
    expect(madhugiriCopra.latest?.price_date).toBe("2026-12-07");
    expect(madhugiriCopra.latest?.modal_price_per_kg).toBe(108);
    expect(madhugiriCopra.latest?.min_price_per_kg).toBe(98);
    expect(madhugiriCopra.latest?.max_price_per_kg).toBe(110);
    expect(madhugiriCopra.previousReports[0]?.price_date).toBe("2026-12-04");
    expect(madhugiriCopra.previousReports[0]?.modal_price_per_kg).toBe(275);

    const siraCopra = getMarketCropPriceSummary(combined, bySlug("apmc-sira").id, "Copra", { now });
    expect(siraCopra.latest?.modal_price_per_kg).toBe(107);
    expect(siraCopra.previousReports[0]?.price_date).toBe("2026-12-03");
    expect(siraCopra.previousReports[0]?.modal_price_per_kg).toBe(110);

    // 4-6: Arecanut across Madhugiri, Tiptur, Sira
    expect(getMarketCropPriceSummary(combined, bySlug("apmc-madhugiri").id, "Arecanut", { now }).latest?.modal_price_per_kg).toBe(240);
    expect(getMarketCropPriceSummary(combined, bySlug("apmc-tiptur").id, "Arecanut", { now }).latest?.modal_price_per_kg).toBe(414.2);
    expect(getMarketCropPriceSummary(combined, bySlug("apmc-sira").id, "Arecanut", { now }).latest?.modal_price_per_kg).toBe(276.62);

    // 7-8: Ragi across Sira & Gubbi
    expect(getMarketCropPriceSummary(combined, bySlug("apmc-sira").id, "Ragi", { now }).latest?.modal_price_per_kg).toBe(37.5);
    const gubbiRagi = getMarketCropPriceSummary(combined, bySlug("apmc-gubbi").id, "Ragi", { now });
    expect(gubbiRagi.latest?.modal_price_per_kg).toBe(35);
    expect(gubbiRagi.previousReports[0]?.price_date).toBe("2026-12-09");
    expect(gubbiRagi.previousReports[0]?.modal_price_per_kg).toBe(38);

    // Unreported Tumakuru crop/yard returns null even with includeDemoFallback = true
    expect(
      getMarketCropPriceSummary(combined, bySlug("apmc-tumakuru-batawadi").id, "Banana", {
        now,
        includeDemoFallback: true,
        marketDistrict: "Tumakuru",
      }).latest,
    ).toBeNull();

    // Coconut reference price in Tumakuru preserves INR/piece units (+₹1/piece, +₹2/piece)
    // Auto picks Gubbi (alphabetical tie-breaker on 2026-12-08: ₹2.50/piece); preferredMarketId Sira picks ₹23.91/piece
    const coconutGubbiRef = selectReferencePrice({
      markets: seed.markets,
      prices: combined,
      cropName: "Coconut",
      district: "Tumakuru",
      now,
      allowDemoFallback: true,
    });
    expect(coconutGubbiRef.available).toBe(true);
    if (coconutGubbiRef.available) {
      expect(coconutGubbiRef.reference.unit).toBe("INR/piece");
      expect(coconutGubbiRef.reference.price_per_kg).toBe(2.5);
      expect(coconutGubbiRef.reference.suggested_price_per_kg).toBe(3.5);
      expect(coconutGubbiRef.reference.max_permitted_price_per_kg).toBe(4.5);
      expect(coconutGubbiRef.reference.is_demo).toBe(false);
    }

    const coconutSiraRef = selectReferencePrice({
      markets: seed.markets,
      prices: combined,
      cropName: "Coconut",
      district: "Tumakuru",
      preferredMarketId: bySlug("apmc-sira").id,
      now,
      allowDemoFallback: true,
    });
    expect(coconutSiraRef.available).toBe(true);
    if (coconutSiraRef.available) {
      expect(coconutSiraRef.reference.unit).toBe("INR/piece");
      expect(coconutSiraRef.reference.price_per_kg).toBe(23.91);
      expect(coconutSiraRef.reference.suggested_price_per_kg).toBe(24.91);
      expect(coconutSiraRef.reference.max_permitted_price_per_kg).toBe(25.91);
      expect(coconutSiraRef.reference.is_demo).toBe(false);
    }

    // Mandya falls back to labelled DEMO DATA – NOT OFFICIAL when allowDemoFallback is enabled
    const mandyaBananaRef = selectReferencePrice({
      markets: seed.markets,
      prices: combined,
      cropName: "Banana",
      district: "Mandya",
      now,
      allowDemoFallback: true,
    });
    expect(mandyaBananaRef.available).toBe(true);
    if (mandyaBananaRef.available) {
      expect(mandyaBananaRef.reference.is_demo).toBe(true);
      expect(mandyaBananaRef.reference.source).toBe(DEMO_NOT_OFFICIAL_SOURCE);
    }
  });

  it("parses expanded Dec 2026 KRAMA nearby & additional Tumakuru exports cleanly without rejecting any rows", () => {
    const nearby = parseVerifiedKramaNearbyDec2026Exports(new Date("2026-12-12T14:00:00+05:30"));
    expect(nearby.rejectedCount).toBe(0);
    expect(nearby.latestReportingDate).toBe("2026-12-12");

    const slugs = new Set(nearby.records.map((r) => r.marketSlug));
    // Additional Tumakuru markets
    expect(slugs.has("apmc-turuvekere")).toBe(true);
    expect(slugs.has("apmc-huliyar")).toBe(true);
    // Nearby places around Tumakuru & Mandya/Bengaluru
    expect(slugs.has("apmc-channapatna")).toBe(true);
    expect(slugs.has("apmc-binny-mill")).toBe(true);
    expect(slugs.has("apmc-yeshwanthpur")).toBe(true);
    expect(slugs.has("apmc-doddaballapura")).toBe(true);
    expect(slugs.has("apmc-ramanagara")).toBe(true);
    expect(slugs.has("apmc-mandya")).toBe(true);
    expect(slugs.has("apmc-maddur")).toBe(true);
    expect(slugs.has("apmc-mysuru-bandipalya")).toBe(true);
    expect(slugs.has("apmc-hassan")).toBe(true);
    expect(slugs.has("apmc-arsikere")).toBe(true);
    expect(slugs.has("apmc-channarayapatna")).toBe(true);
    expect(slugs.has("apmc-chitradurga")).toBe(true);

    // Every record is official (not demo)
    setDemoOfficialPrices(nearby.records);
    const saved = getCombinedDemoMarketPrices();
    expect(saved.length).toBeGreaterThanOrEqual(80);
    expect(saved.every((p) => !p.is_demo)).toBe(true);
  });

  it("fills all 20 crops across Tumakuru & Karnataka with yard-specific indicative estimates only where official KRAMA/AGMARKNET is absent, and prioritizes verified recommendations first", () => {
    const tBundle = parseVerifiedKramaTumakuruExports(new Date("2026-12-12T10:00:00Z"));
    const nBundle = parseVerifiedKramaNearbyDec2026Exports(new Date("2026-12-12T10:00:00Z"));
    setDemoOfficialPrices([...tBundle.records, ...nBundle.records]);

    const seed = createDemoSeed();
    const official = getCombinedDemoMarketPrices();
    const indicative = createIndicativePresentationPrices(seed.markets, official);
    const combined = [...official, ...indicative];

    // All 20 commodities have coverage in every Tumakuru market (10 yards)
    const tumakuruMarkets = seed.markets.filter((m) => m.district === "Tumakuru");
    expect(tumakuruMarkets).toHaveLength(10);
    for (const tm of tumakuruMarkets) {
      for (const crop of KARNATAKA_COMMODITIES) {
        const sum = getMarketCropPriceSummary(combined, tm.id, crop, {
          includeIndicativeFallback: true,
          marketDistrict: tm.district,
          now: new Date("2026-12-12T10:00:00Z"),
        });
        expect(sum.latest).not.toBeNull();
      }
    }

    // Verified official KRAMA records NEVER get replaced by indicative estimates
    const tipturId = tumakuruMarkets.find((m) => m.slug === "apmc-tiptur")!.id;
    const tipturCopra = getMarketCropPriceSummary(combined, tipturId, "Copra", {
      includeIndicativeFallback: true,
    });
    expect(tipturCopra.latest?.is_demo).toBe(false);
    expect(tipturCopra.latest?.modal_price_per_kg).toBe(297.18);
    expect(tipturCopra.latest?.price_date).toBe("2026-12-10");

    // Indicative estimates never fabricate reporting dates or claim KRAMA/AGMARKNET source, and differ per yard
    const batavadiId = tumakuruMarkets.find((m) => m.slug === "apmc-tumakuru-batawadi")!.id;
    const gubbiId = tumakuruMarkets.find((m) => m.slug === "apmc-gubbi")!.id;
    const batavadiTomato = getMarketCropPriceSummary(combined, batavadiId, "Tomato", {
      includeIndicativeFallback: true,
    });
    const gubbiTomato = getMarketCropPriceSummary(combined, gubbiId, "Tomato", {
      includeIndicativeFallback: true,
    });
    expect(batavadiTomato.latest?.is_demo).toBe(true);
    expect(batavadiTomato.latest?.price_date).toBe("");
    expect(batavadiTomato.latest?.source).toBe(INDICATIVE_ESTIMATE_SOURCE);
    expect(batavadiTomato.latest?.modal_price_per_kg).not.toBe(gubbiTomato.latest?.modal_price_per_kg);

    // Recommendations: Banana uses verified KRAMA markets first (Channapatna, Binny Mill, Mysuru -> 0 indicative needed),
    // while Chilli (0 official KRAMA) falls back to clearly marked indicative recommendations
    const bananaTop3 = rankMarketsForCrop({
      markets: seed.markets,
      prices: combined,
      demands: seed.demands,
      vehicles: seed.vehicles,
      cropName: "Banana",
      quantityKg: 1000,
      origin: { lat: 13.34, lng: 77.1 },
      now: new Date("2026-12-12T10:00:00Z"),
      includeIndicativeFallback: true,
    });
    expect(bananaTop3).toHaveLength(3);
    expect(bananaTop3.every((r) => !r.priceIsDemo)).toBe(true);

    const chilliTop3 = rankMarketsForCrop({
      markets: seed.markets,
      prices: combined,
      demands: seed.demands,
      vehicles: seed.vehicles,
      cropName: "Chilli",
      quantityKg: 1000,
      origin: { lat: 13.34, lng: 77.1 },
      now: new Date("2026-12-12T10:00:00Z"),
      includeIndicativeFallback: true,
    });
    expect(chilliTop3).toHaveLength(3);
    expect(chilliTop3.every((r) => r.priceIsDemo)).toBe(true);
    expect(chilliTop3.every((r) => r.reportingType === "indicative_estimate")).toBe(true);
  });
});

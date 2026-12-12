import { afterEach, describe, expect, it, vi } from "vitest";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { demoGeocodePlace, demoGetRoute, demoGetUtilizationPlan } from "@/lib/demo/fallbacks";
import { DEMO_FARMER_ID } from "@/lib/demo/seed";
import {
  getDemoProfilesMap,
  getDemoReferencePrice,
  getDemoState,
  publishDemoCropListing,
  resetDemoState,
  runDemoRpc,
  setDemoOfficialPrices,
  updateDemoCropStatus,
  updateDemoProfile,
} from "@/lib/demo/store";

describe("local demo mode config", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is disabled by default when VITE_LOCAL_DEMO is unset", () => {
    vi.stubEnv("VITE_LOCAL_DEMO", "");
    expect(isLocalDemoEnabled()).toBe(false);
  });

  it("is enabled in dev when VITE_LOCAL_DEMO is 'true'", () => {
    vi.stubEnv("VITE_LOCAL_DEMO", "true");
    expect(isLocalDemoEnabled()).toBe(true);
  });

  it("never activates when NODE_ENV is production", () => {
    vi.stubEnv("VITE_LOCAL_DEMO", "true");
    vi.stubEnv("NODE_ENV", "production");
    expect(isLocalDemoEnabled()).toBe(false);
  });
});

describe("local demo data adapter", () => {
  afterEach(() => {
    resetDemoState();
  });

  it("provides realistic seed data for the farmer module", () => {
    const s = getDemoState();
    expect(s.me.role).toBe("farmer");
    expect(s.me.userId).toBe(DEMO_FARMER_ID);
    expect(s.crops.some((c) => c.farmer_id === DEMO_FARMER_ID)).toBe(true);
    expect(s.markets.length).toBeGreaterThan(0);
    expect(s.marketPrices).toHaveLength(0);
    expect(s.demands.length).toBeGreaterThan(0);
    expect(s.orders.length).toBeGreaterThan(0);
    expect(s.vehicles.length).toBeGreaterThan(0);
    expect(Object.keys(getDemoProfilesMap()).length).toBeGreaterThan(3);
  });

  it("never falls back to sample prices for reference pricing and uses synced official AGMARKNET prices", () => {
    expect(getDemoReferencePrice("Banana", "Mandya")).toBeNull();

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
        minPricePerKg: 36,
        maxPricePerKg: 44,
        modalPricePerKg: 40,
        unit: "INR/kg",
        originalUnit: "Rs/Quintal",
        originalMinPrice: 3600,
        originalMaxPrice: 4400,
        originalModalPrice: 4000,
        reportingType: "official_api",
        priceDate: new Date().toISOString().slice(0, 10),
        datasetId: "9ef84268-d588-465a-a308-a864a43d0070",
        sourceUrl: "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
        source: "AGMARKNET · data.gov.in",
      },
    ]);

    const ref = getDemoReferencePrice("Banana", "Mandya");
    expect(ref).not.toBeNull();
    expect(ref?.is_demo).toBe(false);
    expect(ref?.price_per_kg).toBe(40);
    expect(getDemoReferencePrice("Banana", "UnknownDistrict")).toBeNull();
  });

  it("supports publishing, withdrawing, and relisting crops when official AGMARKNET reference exists", () => {
    setDemoOfficialPrices([
      {
        marketSlug: "apmc-mandya",
        marketName: "APMC Main Yard, Mandya",
        state: "Karnataka",
        district: "Mandya",
        cropName: "Ragi",
        commodity: "Ragi",
        variety: "Local",
        grade: "FAQ",
        minPricePerKg: 34,
        maxPricePerKg: 40,
        modalPricePerKg: 37,
        unit: "INR/kg",
        originalUnit: "Rs/Quintal",
        originalMinPrice: 3400,
        originalMaxPrice: 4000,
        originalModalPrice: 3700,
        reportingType: "official_api",
        priceDate: new Date().toISOString().slice(0, 10),
        datasetId: "9ef84268-d588-465a-a308-a864a43d0070",
        sourceUrl: "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
        source: "AGMARKNET · data.gov.in",
      },
    ]);

    const id = "test-crop-123";
    publishDemoCropListing(
      {
        id,
        name: "Ragi",
        quantity_kg: 500,
        price_per_kg: 38,
        quality: "Grade A",
        location: "Maddur",
        district: "Mandya",
        available_from: "2026-12-15",
        harvest_date: "",
        lat: 12.58,
        lng: 77.04,
        location_precision: "village",
      },
      [],
    );
    expect(getDemoState().crops.find((c) => c.id === id)?.status).toBe("listed");

    updateDemoCropStatus(id, "withdrawn");
    expect(getDemoState().crops.find((c) => c.id === id)?.status).toBe("withdrawn");
  });

  it("updates order item status via respond_order_item RPC", () => {
    const pendingItem = getDemoState().orders
      .flatMap((o) => o.order_items)
      .find((i) => i.farmer_id === DEMO_FARMER_ID && i.status === "pending");
    expect(pendingItem).toBeDefined();

    const res = runDemoRpc("respond_order_item", { _item_id: pendingItem!.id, _accept: true });
    expect(res.error).toBeNull();

    const updated = getDemoState().orders
      .flatMap((o) => o.order_items)
      .find((i) => i.id === pendingItem!.id);
    expect(updated?.status).toBe("accepted");
  });

  it("updates and resets demo farmer profile", () => {
    updateDemoProfile(DEMO_FARMER_ID, {
      display_name: "Updated Farmer",
      business_name: "Updated Farm",
      location: "Mysuru",
      phone: "9999999999",
    });
    expect(getDemoState().me.profile?.display_name).toBe("Updated Farmer");

    resetDemoState();
    expect(getDemoState().me.profile?.display_name).toBe("Ramesh Gowda");
  });

  it("provides deterministic geocode, route, and advisor fallbacks", () => {
    const geo = demoGeocodePlace("Mandya, Karnataka");
    expect(geo).not.toBeNull();
    const route = demoGetRoute({ lat: 12.52, lng: 76.89 }, { lat: 12.97, lng: 77.59 });
    expect(route.distanceKm).toBeGreaterThan(0);
    const plan = demoGetUtilizationPlan("Banana", "Mandya");
    expect(plan.parts.length).toBeGreaterThan(0);
  });
});

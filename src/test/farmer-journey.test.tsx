import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MarketPreviewCard } from "@/components/app/MarketPreviewCard";
import { createDemoSeed } from "@/lib/demo/seed";
import { demoExplainTopMarkets } from "@/lib/demo/fallbacks";
import { getDemoState, resetDemoState, runDemoRpc } from "@/lib/demo/store";
import { parseMarketExplanationsJson } from "@/lib/groq.server";
import { rankMarketsForCrop } from "@/lib/recommend";
import { matchVehiclesForMarket } from "@/lib/transport-match";

describe("Core Farmer Journey — Recommendations, Transport Matching & Booking", () => {
  afterEach(() => {
    resetDemoState();
  });

  it("ranks top 3 markets deterministically from official AGMARKNET prices without fabricating missing prices", () => {
    const seed = createDemoSeed();
    const today = new Date().toISOString().slice(0, 10);
    const officialPrices = [
      {
        id: "ogd-1",
        market_id: "demo-mkt-001",
        crop_name: "Banana",
        commodity: "Banana",
        variety: "Yelakki",
        grade: "FAQ",
        state: "Karnataka",
        district: "Mandya",
        market_name: "APMC Main Yard, Mandya",
        price_per_kg: 40,
        modal_price_per_kg: 40,
        min_price_per_kg: 36,
        max_price_per_kg: 43,
        price_date: today,
        source: "AGMARKNET · data.gov.in",
        dataset_id: "9ef84268-d588-465a-a308-a864a43d0070",
        source_url: "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
        unit: "INR/kg",
        original_unit: "Rs/Quintal",
        original_min_price: 3600,
        original_max_price: 4300,
        original_modal_price: 4000,
        raw_modal_quintal: 4000,
        arrivals_qty: null,
        arrivals_unit: null,
        reporting_type: "official_api",
        is_demo: false,
        last_updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      },
      {
        id: "ogd-2",
        market_id: "demo-mkt-002",
        crop_name: "Banana",
        commodity: "Banana",
        variety: "Yelakki",
        grade: "FAQ",
        state: "Karnataka",
        district: "Mysuru",
        market_name: "APMC Bandipalya Main Yard, Mysuru",
        price_per_kg: 44,
        modal_price_per_kg: 44,
        min_price_per_kg: 40,
        max_price_per_kg: 47,
        price_date: today,
        source: "AGMARKNET · data.gov.in",
        dataset_id: "9ef84268-d588-465a-a308-a864a43d0070",
        source_url: "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
        unit: "INR/kg",
        original_unit: "Rs/Quintal",
        original_min_price: 3600,
        original_max_price: 4300,
        original_modal_price: 4000,
        raw_modal_quintal: 4000,
        arrivals_qty: null,
        arrivals_unit: null,
        reporting_type: "official_api",
        is_demo: false,
        last_updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      },
      {
        id: "ogd-3",
        market_id: "demo-mkt-003",
        crop_name: "Banana",
        commodity: "Banana",
        variety: "Yelakki",
        grade: "FAQ",
        state: "Karnataka",
        district: "Bengaluru Urban",
        market_name: "APMC Main Yard, Yeshwanthpur (Bengaluru)",
        price_per_kg: 49,
        modal_price_per_kg: 49,
        min_price_per_kg: 45,
        max_price_per_kg: 53,
        price_date: today,
        source: "AGMARKNET · data.gov.in",
        dataset_id: "9ef84268-d588-465a-a308-a864a43d0070",
        source_url: "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
        unit: "INR/kg",
        original_unit: "Rs/Quintal",
        original_min_price: 3600,
        original_max_price: 4300,
        original_modal_price: 4000,
        raw_modal_quintal: 4000,
        arrivals_qty: null,
        arrivals_unit: null,
        reporting_type: "official_api",
        is_demo: false,
        last_updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      },
    ];

    const ranked = rankMarketsForCrop({
      markets: seed.markets,
      prices: officialPrices,
      demands: seed.demands,
      vehicles: seed.vehicles,
      cropName: "Yelakki Banana",
      quantityKg: 1000,
      origin: { lat: 12.5844, lng: 77.0439 },
      limit: 3,
    });

    expect(ranked).toHaveLength(3);
    expect(ranked[0]!.net).toBeGreaterThanOrEqual(ranked[1]!.net);
    expect(ranked[1]!.net).toBeGreaterThanOrEqual(ranked[2]!.net);
    // Maddur has no Banana price -> must never be fabricated
    expect(ranked.some((r) => r.id === "demo-mkt-004")).toBe(false);
    expect(ranked[0]!.priceIsDemo).toBe(false);
    expect(ranked[0]!.distanceSource).toBe("estimated_road");
  });

  it("parses Groq market explanations and rejects unknown market IDs", () => {
    const parsed = parseMarketExplanationsJson(
      JSON.stringify({
        explanations: [
          { marketId: "m1", reason: "Highest net return due to lower transport cost." },
          { marketId: "hallucinated-id", reason: "Should be filtered out." },
        ],
      }),
      ["m1", "m2"],
    );

    expect(parsed.source).toBe("groq");
    expect(parsed.explanations).toHaveLength(1);
    expect(parsed.explanations[0]?.marketId).toBe("m1");

    const demoExp = demoExplainTopMarkets({
      crop: "Banana",
      quantityKg: 1000,
      originLabel: "Mandya",
      markets: [
        {
          marketId: "m1",
          name: "Mandya APMC",
          district: "Mandya",
          marketType: "apmc",
          pricePerKg: 40,
          distanceKm: 12,
          gross: 40000,
          transport: 228,
          handling: 500,
          fees: 400,
          net: 38872,
          demandCount: 1,
          rating: 4.3,
        },
      ],
    });
    expect(demoExp.source).toBe("deterministic");
    expect(demoExp.explanations[0]?.reason).toContain("38,872");
  });

  it("matches available vehicles by capacity fit, proximity, and estimated fare", () => {
    const seed = createDemoSeed();
    const vehicles = seed.vehicles.map((v, idx) =>
      idx === 0 ? { ...v, available: false } : v,
    );
    const targetMarket = seed.markets.find((m) => m.id === "demo-mkt-003")!;

    const matches = matchVehiclesForMarket({
      vehicles,
      profiles: seed.profiles,
      origin: { lat: 12.5844, lng: 77.0439 },
      market: targetMarket,
      quantityKg: 1400,
    });

    // Unavailable vehicle excluded
    expect(matches.some((m) => m.vehicle.id === "demo-veh-001")).toBe(false);
    expect(matches.length).toBe(3);
    expect(matches[0]!.fitsSingleTrip).toBe(true);
    expect(matches[0]!.estimatedFare).toBeLessThanOrEqual(matches[1]!.estimatedFare);
    expect(matches[0]!.transporter?.display_name).toBeTruthy();
  });

  it("supports end-to-end demo transport request, accept, start trip, and delivery", () => {
    const beforeCount = getDemoState().transportRequests.length;
    const reqRes = runDemoRpc("request_vehicle_transport", {
      _market_id: "demo-mkt-003",
      _vehicle_id: "demo-veh-002",
      _crop_id: "demo-crop-001",
      _crop_name: "Yelakki Banana",
      _quantity_kg: 1000,
      _pickup_location: "Maddur, Mandya",
      _pickup_lat: 12.5844,
      _pickup_lng: 77.0439,
      _preferred_date: "2026-12-20",
      _estimated_distance_km: 88,
      _estimated_duration_min: 126,
      _estimated_fare: 2024,
      _note: "Morning pickup",
    });
    expect(reqRes.error).toBeNull();
    expect(getDemoState().transportRequests.length).toBe(beforeCount + 1);

    const created = getDemoState().transportRequests[0]!;
    expect(created.status).toBe("pending");

    const acc = runDemoRpc("respond_transport_request", {
      _request_id: created.id,
      _accept: true,
      _note: "Confirmed for 6 AM",
    });
    expect(acc.error).toBeNull();
    expect(getDemoState().transportRequests[0]?.status).toBe("accepted");

    const transit = runDemoRpc("advance_farmer_transport", {
      _request_id: created.id,
      _status: "in_transit",
    });
    expect(transit.error).toBeNull();
    expect(getDemoState().transportRequests[0]?.status).toBe("in_transit");

    const delivered = runDemoRpc("advance_farmer_transport", {
      _request_id: created.id,
      _status: "delivered",
    });
    expect(delivered.error).toBeNull();
    expect(getDemoState().transportRequests[0]?.status).toBe("delivered");
  });

  it("renders MarketPreviewCard with official AGMARKNET crop prices, reporting date, and detail trigger", () => {
    const seed = createDemoSeed();
    const market = seed.markets.find((m) => m.id === "demo-mkt-001")!;
    const today = new Date().toISOString().slice(0, 10);
    const prices = [
      {
        id: "ogd-preview-1",
        market_id: market.id,
        crop_name: "Banana",
        commodity: "Banana",
        variety: "Yelakki",
        grade: "FAQ",
        state: "Karnataka",
        district: "Mandya",
        market_name: market.name,
        price_per_kg: 40,
        modal_price_per_kg: 40,
        min_price_per_kg: 36,
        max_price_per_kg: 43,
        price_date: today,
        source: "AGMARKNET · data.gov.in",
        dataset_id: "9ef84268-d588-465a-a308-a864a43d0070",
        source_url: "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
        unit: "INR/kg",
        original_unit: "Rs/Quintal",
        original_min_price: 3600,
        original_max_price: 4300,
        original_modal_price: 4000,
        raw_modal_quintal: 4000,
        arrivals_qty: null,
        arrivals_unit: null,
        reporting_type: "official_api",
        is_demo: false,
        last_updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      },
    ];
    const onOpenDetails = vi.fn();

    render(
      <MarketPreviewCard
        market={market}
        prices={prices}
        activeCrop="Banana"
        distanceKm={14.2}
        isRoadDistance={true}
        onOpenDetails={onOpenDetails}
        onClose={() => {}}
      />,
    );

    expect(screen.getByText(market.name)).toBeInTheDocument();
    expect(screen.getByText(/14\.2 km/)).toBeInTheDocument();
    expect(screen.getByText(/₹40\/kg/)).toBeInTheDocument();
    expect(screen.getByText(/OFFICIAL API/)).toBeInTheDocument();
    expect(screen.getByText(/AGMARKNET · data\.gov\.in/)).toBeInTheDocument();
    expect(screen.getByText(/Reported:/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /View Details & Transport/i }));
    expect(onOpenDetails).toHaveBeenCalledTimes(1);
  });

  it("supports multi-role buyer offer -> farmer accept -> direct order confirmation -> delivery completion", () => {
    const state = getDemoState();
    const crop = state.crops.find((c) => c.status === "listed")!;
    const initialQty = Number(crop.quantity_kg);

    // 1. Buyer sends a purchase offer for 250 kg at custom offer price ₹43/kg
    const proposeRes = runDemoRpc("propose_order", {
      _crop_name: crop.name,
      _delivery_location: "Bengaluru Urban",
      _demand_id: null,
      _items: [{ crop_id: crop.id, quantity_kg: 250, price_per_kg: 43 }],
    });
    expect(proposeRes.error).toBeNull();

    const order = getDemoState().orders[0]!;
    expect(order.status).toBe("aggregating");
    expect(order.order_items[0]?.price_per_kg).toBe(43);
    expect(order.order_items[0]?.status).toBe("pending");

    // Direct confirmation is blocked until farmer accepts
    const prematureConfirm = runDemoRpc("confirm_direct_order", { _order_id: order.id });
    expect(prematureConfirm.error).not.toBeNull();

    // 2. Farmer accepts the offer
    const respondRes = runDemoRpc("respond_order_item", {
      _item_id: order.order_items[0]!.id,
      _accept: true,
    });
    expect(respondRes.error).toBeNull();
    expect(getDemoState().orders[0]!.order_items[0]!.status).toBe("accepted");

    // 3. Buyer confirms the accepted direct order & marks delivered
    const confirmRes = runDemoRpc("confirm_direct_order", { _order_id: order.id });
    expect(confirmRes.error).toBeNull();
    expect(getDemoState().orders[0]!.status).toBe("confirmed");

    // Crop inventory is decremented cleanly
    const updatedCrop = getDemoState().crops.find((c) => c.id === crop.id)!;
    expect(Number(updatedCrop.quantity_kg)).toBe(initialQty - 250);

    const deliveredRes = runDemoRpc("advance_shipment", {
      _order_id: order.id,
      _status: "delivered",
    });
    expect(deliveredRes.error).toBeNull();
    expect(getDemoState().orders[0]!.status).toBe("delivered");
  });
});

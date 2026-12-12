import { afterEach, describe, expect, it } from "vitest";
import {
  addDemoDemand,
  addDemoVehicle,
  clearDemoSession,
  getDemoMe,
  getDemoState,
  removeDemoVehicle,
  resetDemoState,
  runDemoRpc,
  setActiveDemoRole,
  updateDemoDemandStatus,
  updateDemoVehicle,
} from "@/lib/demo/store";
import { DEMO_BUYER_1, DEMO_FARMER_ID, DEMO_TRANSPORTER_1 } from "@/lib/demo/seed";
import { getPendingAuthRole, setPendingAuthRole } from "@/lib/session";

describe("Multi-role demo auth & Buyer/Transporter workflows", () => {
  afterEach(() => {
    clearDemoSession();
    setPendingAuthRole(null);
    resetDemoState();
  });

  it("starts signed out in demo mode and supports Farmer, Buyer, and Transporter login + logout", () => {
    clearDemoSession();
    expect(getDemoMe()).toBeNull();

    const farmer = setActiveDemoRole("farmer");
    expect(farmer?.role).toBe("farmer");
    expect(farmer?.userId).toBe(DEMO_FARMER_ID);

    clearDemoSession();
    expect(getDemoMe()).toBeNull();

    const buyer = setActiveDemoRole("buyer");
    expect(buyer?.role).toBe("buyer");
    expect(buyer?.userId).toBe(DEMO_BUYER_1);

    clearDemoSession();
    expect(getDemoMe()).toBeNull();

    const transporter = setActiveDemoRole("transporter");
    expect(transporter?.role).toBe("transporter");
    expect(transporter?.userId).toBe(DEMO_TRANSPORTER_1);

    clearDemoSession();
    expect(getDemoMe()).toBeNull();
  });

  it("remembers pending auth role for Supabase onboarding and clears on signout", () => {
    expect(getPendingAuthRole()).toBeNull();
    setPendingAuthRole("buyer");
    expect(getPendingAuthRole()).toBe("buyer");
    setPendingAuthRole("transporter");
    expect(getPendingAuthRole()).toBe("transporter");
    setPendingAuthRole(null);
    expect(getPendingAuthRole()).toBeNull();
  });

  it("supports Buyer demand posting, status toggle, order proposal, and quote acceptance in demo mode", () => {
    setActiveDemoRole("buyer");
    const beforeDemands = getDemoState().demands.length;
    addDemoDemand({
      buyer_id: DEMO_BUYER_1,
      crop_name: "Onion",
      quantity_kg: 500,
      target_price_per_kg: 32,
      delivery_location: "Bengaluru",
      needed_by: "2026-12-28",
    });
    expect(getDemoState().demands.length).toBe(beforeDemands + 1);
    const createdDemand = getDemoState().demands[0]!;
    updateDemoDemandStatus(createdDemand.id, "closed");
    expect(getDemoState().demands[0]?.status).toBe("closed");

    const beforeOrders = getDemoState().orders.length;
    const proposeRes = runDemoRpc("propose_order", {
      _crop_name: "Yelakki Banana",
      _delivery_location: "Electronic City, Bengaluru",
      _demand_id: null,
      _items: [{ crop_id: "demo-crop-001", quantity_kg: 300 }],
    });
    expect(proposeRes.error).toBeNull();
    expect(getDemoState().orders.length).toBe(beforeOrders + 1);

    // Transporter quotes on the existing aggregating order demo-order-001, then Buyer accepts
    setActiveDemoRole("transporter");
    const quoteRes = runDemoRpc("submit_quote", {
      _order_id: "demo-order-001",
      _fare: 2500,
      _vehicle_id: "demo-veh-002",
      _note: "Direct pickup",
    });
    expect(quoteRes.error).toBeNull();

    setActiveDemoRole("buyer");
    const acceptRes = runDemoRpc("accept_quote", { _quote_id: "demo-tq-001" });
    expect(acceptRes.error).toBeNull();
    expect(getDemoState().orders.find((o) => o.id === "demo-order-001")?.status).toBe("confirmed");
  });

  it("supports Transporter vehicle CRUD and shipment lifecycle in demo mode", () => {
    setActiveDemoRole("transporter");
    const beforeVehicles = getDemoState().vehicles.length;
    addDemoVehicle({
      transporter_id: DEMO_TRANSPORTER_1,
      vehicle_type: "Mahindra Jeeto",
      registration: "KA 11 XY 9900",
      capacity_kg: 750,
      rate_per_km: 16,
      base_location: "Mandya",
      base_district: "Mandya",
      base_lat: 12.52,
      base_lng: 76.89,
    });
    expect(getDemoState().vehicles.length).toBe(beforeVehicles + 1);
    const newVeh = getDemoState().vehicles[0]!;
    updateDemoVehicle(newVeh.id, { available: false });
    expect(getDemoState().vehicles[0]?.available).toBe(false);
    removeDemoVehicle(newVeh.id);
    expect(getDemoState().vehicles.length).toBe(beforeVehicles);

    // Advance an in_transit order to arrived
    const arrivedRes = runDemoRpc("advance_shipment", {
      _order_id: "demo-order-002",
      _status: "arrived",
    });
    expect(arrivedRes.error).toBeNull();
    expect(getDemoState().orders.find((o) => o.id === "demo-order-002")?.status).toBe("arrived");
  });
});

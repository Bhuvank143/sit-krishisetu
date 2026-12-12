import { describe, expect, it } from "vitest";
import { evaluate, shareByWeight, topMarkets, transportCost } from "@/lib/recommend";

describe("market recommendation maths", () => {
  it("a closer market with a lower price can give a higher net return", () => {
    const a = { id: "a", name: "A", pricePerKg: 30, distanceKm: 20, rating: 4 };
    const b = { id: "b", name: "B", pricePerKg: 32, distanceKm: 100, rating: 4 };
    // 1,000 kg at ₹50/km: A transport ₹1,000, B transport ₹5,000
    const [first] = topMarkets([a, b], 1000, 50);
    expect(first?.id).toBe("a");
    expect(evaluate(a, 1000, 50).transport).toBe(1000);
    expect(evaluate(b, 1000, 50).transport).toBe(5000);
  });

  it("returns at most three markets", () => {
    const ms = [1, 2, 3, 4, 5].map((i) => ({ id: String(i), name: String(i), pricePerKg: 20 + i, distanceKm: 10, rating: null }));
    expect(topMarkets(ms, 500, 22)).toHaveLength(3);
  });

  it("needs a second trip once the load exceeds one truck", () => {
    expect(transportCost(10, 1600, 20).trips).toBe(2);
    expect(transportCost(10, 1600, 20).cost).toBe(400);
  });

  it("group transport cost is shared by weight, not equally", () => {
    // ₹1,000 trip, 600 kg + 400 kg
    expect(shareByWeight(1000, 600, 1000)).toBe(600);
    expect(shareByWeight(1000, 400, 1000)).toBe(400);
  });
});

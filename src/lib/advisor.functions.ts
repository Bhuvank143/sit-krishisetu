import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type UtilizationPlan = {
  summary: string;
  parts: { part: string; uses: string[]; buyers: string[] }[];
  caution: string;
};

export type MarketExplanationCandidate = {
  marketId: string;
  name: string;
  district: string;
  marketType: string;
  pricePerKg: number;
  distanceKm: number;
  gross: number;
  transport: number;
  handling: number;
  fees: number;
  net: number;
  demandCount: number;
  rating: number | null;
};

export type MarketExplanationRequest = {
  crop: string;
  quantityKg: number;
  originLabel: string;
  markets: MarketExplanationCandidate[];
};

export type MarketExplanationResponse = {
  explanations: Array<{ marketId: string; reason: string }>;
  source: "groq" | "deterministic";
};

export const getUtilizationPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { crop: string; location?: string }) => {
    const crop = String(input.crop ?? "").trim().slice(0, 60);
    if (!crop) throw new Error("Crop name is required");
    return { crop, location: String(input.location ?? "").slice(0, 80) };
  })
  .handler(async ({ data }): Promise<UtilizationPlan> => {
    const { generateUtilizationPlanWithGroq } = await import("@/lib/groq.server");
    return generateUtilizationPlanWithGroq(data);
  });

export const explainTopMarkets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: MarketExplanationRequest) => {
    const crop = String(input.crop ?? "").trim().slice(0, 60);
    if (!crop) throw new Error("Crop name is required");
    if (!Array.isArray(input.markets) || input.markets.length === 0) {
      throw new Error("At least one market candidate is required");
    }
    return {
      crop,
      quantityKg: Number(input.quantityKg) || 0,
      originLabel: String(input.originLabel ?? "").slice(0, 80),
      markets: input.markets.slice(0, 3),
    };
  })
  .handler(async ({ data }): Promise<MarketExplanationResponse> => {
    const { explainTopMarketsWithGroq } = await import("@/lib/groq.server");
    return explainTopMarketsWithGroq(data);
  });

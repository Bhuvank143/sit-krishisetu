import { useEffect } from "react";
import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import {
  getCombinedDemoMarketPrices,
  getDemoImportLogs,
  getDemoProfilesMap,
  getDemoReferenceLookup,
  getDemoState,
} from "@/lib/demo/store";
import {
  LISTING_MAX_DELTA_INR,
  LISTING_SUGGESTED_DELTA_INR,
  type ReferenceLookupResult,
  type ReferencePriceData,
} from "@/lib/pricing";

export type Crop = Tables<"crops">;
export type Demand = Tables<"demands">;
export type Vehicle = Tables<"vehicles">;
export type Quote = Tables<"transport_quotes">;
export type OrderItem = Tables<"order_items"> & { crops: Pick<Crop, "name" | "location"> | null };
export type Order = Tables<"orders"> & { order_items: OrderItem[]; transport_quotes: Quote[] };

function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export const profilesQuery = queryOptions({
  queryKey: ["profiles"],
  queryFn: async () => {
    if (isLocalDemoEnabled()) return getDemoProfilesMap();
    const rows = must(await supabase.from("profiles").select("id,display_name,business_name,location"));
    return Object.fromEntries(rows.map((p) => [p.id, p])) as Record<
      string,
      { id: string; display_name: string; business_name: string | null; location: string | null }
    >;
  },
});

export const cropsQuery = queryOptions({
  queryKey: ["crops"],
  queryFn: async () =>
    isLocalDemoEnabled()
      ? [...getDemoState().crops]
      : must(await supabase.from("crops").select("*").order("created_at", { ascending: false })),
});

export const demandsQuery = queryOptions({
  queryKey: ["demands"],
  queryFn: async () =>
    isLocalDemoEnabled()
      ? [...getDemoState().demands]
      : must(await supabase.from("demands").select("*").order("created_at", { ascending: false })),
});

export const vehiclesQuery = queryOptions({
  queryKey: ["vehicles"],
  queryFn: async () =>
    isLocalDemoEnabled()
      ? [...getDemoState().vehicles]
      : must(await supabase.from("vehicles").select("*").order("created_at", { ascending: false })),
});

export type Market = Tables<"markets">;
export type MarketPrice = Tables<"market_prices">;
export type MarketPriceSyncLog = Tables<"market_price_sync_logs">;
export type MarketPriceImportLog = Tables<"market_price_import_logs">;

export const marketsQuery = queryOptions({
  queryKey: ["markets"],
  queryFn: async () =>
    isLocalDemoEnabled()
      ? [...getDemoState().markets].filter((m) => !m.is_demo).sort((a, b) => a.name.localeCompare(b.name))
      : must(await supabase.from("markets").select("*").eq("is_demo", false).order("name")),
});

export const marketPricesQuery = queryOptions({
  queryKey: ["market_prices"],
  queryFn: async () =>
    isLocalDemoEnabled()
      ? getCombinedDemoMarketPrices()
      : must(
          await supabase
            .from("market_prices")
            .select("*")
            .eq("is_demo", false)
            .order("price_date", { ascending: false }),
        ),
});

export const priceSyncLogsQuery = queryOptions({
  queryKey: ["market_price_sync_logs"],
  queryFn: async (): Promise<MarketPriceSyncLog[]> =>
    isLocalDemoEnabled()
      ? []
      : must(
          await supabase
            .from("market_price_sync_logs")
            .select("*")
            .order("synced_at", { ascending: false })
            .limit(5),
        ),
});

export const priceImportLogsQuery = queryOptions({
  queryKey: ["market_price_import_logs"],
  queryFn: async (): Promise<MarketPriceImportLog[]> =>
    isLocalDemoEnabled()
      ? getDemoImportLogs()
      : must(
          await supabase
            .from("market_price_import_logs")
            .select("*")
            .order("imported_at", { ascending: false })
            .limit(20),
        ),
});

export type TransportGroup = Tables<"transport_groups"> & { transport_group_members: Tables<"transport_group_members">[] };
export type TransportRequest = Tables<"transport_requests">;

export const transportRequestsQuery = queryOptions({
  queryKey: ["transport_requests"],
  queryFn: async () =>
    isLocalDemoEnabled()
      ? [...getDemoState().transportRequests]
      : must(await supabase.from("transport_requests").select("*").order("created_at", { ascending: false })),
});

export const transportGroupsQuery = queryOptions({
  queryKey: ["transport_groups"],
  queryFn: async () =>
    isLocalDemoEnabled()
      ? [...getDemoState().transportGroups]
      : (must(
          await supabase
            .from("transport_groups")
            .select("*, transport_group_members(*)")
            .neq("status", "cancelled")
            .order("departure_date"),
        ) as TransportGroup[]),
});

export type Reference = ReferencePriceData;
export { LISTING_MAX_DELTA_INR, LISTING_SUGGESTED_DELTA_INR };

/**
 * Fetch deterministic single-market official reference price for a crop in a district.
 * Never falls back to demo prices in production mode.
 */
export async function fetchReferenceLookup(
  crop: string,
  district: string,
  preferredMarketId?: string | null,
): Promise<ReferenceLookupResult> {
  if (!crop.trim() || !district.trim()) {
    return {
      available: false,
      reason: "missing",
      message: "Select both a crop and a district to load the reference modal price.",
    };
  }
  if (isLocalDemoEnabled()) {
    return getDemoReferenceLookup(crop, district, preferredMarketId);
  }
  const { data, error } = await supabase.rpc("crop_reference_price", {
    _crop: crop.trim(),
    _district: district.trim(),
    _preferred_market_id: preferredMarketId ?? null,
  });
  if (error) throw new Error(error.message);
  const r = (data as Array<Record<string, unknown>> | null)?.[0];
  if (!r) {
    return {
      available: false,
      reason: "missing",
      message: preferredMarketId
        ? `No recent official AGMARKNET modal price (within 7 days) is reported for ${crop.trim()} at the selected market.`
        : `No recent official AGMARKNET modal price (within 7 days) is reported for ${crop.trim()} in ${district}. Sync daily AGMARKNET prices or select a district with recent reporting.`,
    };
  }
  const modal = Number(r["price_per_kg"]);
  return {
    available: true,
    reference: {
      price_per_kg: modal,
      min_price_per_kg: r["min_price_per_kg"] != null ? Number(r["min_price_per_kg"]) : null,
      max_price_per_kg: r["max_price_per_kg"] != null ? Number(r["max_price_per_kg"]) : null,
      suggested_price_per_kg: Number(r["suggested_price_per_kg"] ?? modal + LISTING_SUGGESTED_DELTA_INR),
      max_permitted_price_per_kg: Number(r["max_permitted_price_per_kg"] ?? modal + LISTING_MAX_DELTA_INR),
      market_id: String(r["market_id"]),
      market_name: String(r["market_name"]),
      district: String(r["district"]),
      variety: r["variety"] ? String(r["variety"]) : null,
      unit: r["unit"] ? String(r["unit"]) : "INR/kg",
      original_unit: r["original_unit"] ? String(r["original_unit"]) : "Rs/Quintal",
      original_modal_price:
        r["original_modal_price"] != null ? Number(r["original_modal_price"]) : null,
      reporting_type: r["reporting_type"] ? String(r["reporting_type"]) : "official_api",
      source: String(r["source"]),
      source_url: r["source_url"] ? String(r["source_url"]) : null,
      price_date: String(r["price_date"]),
      is_demo: Boolean(r["is_demo"]),
      market_count: Number(r["market_count"] ?? 1),
      selection_reason: String(r["selection_reason"] ?? ""),
    },
  };
}

export const ordersQuery = queryOptions({
  queryKey: ["orders"],
  queryFn: async () =>
    isLocalDemoEnabled()
      ? [...getDemoState().orders]
      : (must(
          await supabase
            .from("orders")
            .select("*, order_items(*, crops(name,location)), transport_quotes(*)")
            .order("created_at", { ascending: false }),
        ) as Order[]),
});

/** Subscribe to marketplace changes so every signed-in device stays in sync. */
export function useLiveMarketplace() {
  const qc = useQueryClient();
  useEffect(() => {
    if (isLocalDemoEnabled()) return;
    const ch = supabase.channel(`market-${Math.random().toString(36).slice(2)}`);
    const tables: Record<string, string[]> = {
      profiles: ["profiles"],
      crops: ["crops", "orders"],
      crop_evidence: ["crop_evidence"],
      demands: ["demands"],
      vehicles: ["vehicles"],
      orders: ["orders"],
      order_items: ["orders"],
      transport_quotes: ["orders"],
      transport_groups: ["transport_groups"],
      transport_group_members: ["transport_groups"],
      transport_requests: ["transport_requests"],
      market_prices: ["market_prices", "crop_reference"],
    };
    for (const [table, keys] of Object.entries(tables)) {
      ch.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      });
    }
    let subscribed = false;
    ch.subscribe((status) => {
      subscribed = status === "SUBSCRIBED";
    });

    const syncAll = () => {
      const keys = ["profiles", "crops", "crop_evidence", "demands", "vehicles", "orders", "transport_groups", "transport_requests"];
      keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") syncAll();
    };
    window.addEventListener("focus", syncAll);
    document.addEventListener("visibilitychange", onVisible);

    // Fallback polling when mobile browser pauses WebSocket before Realtime reconnects
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !subscribed) {
        syncAll();
      }
    }, 8000);

    return () => {
      window.removeEventListener("focus", syncAll);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
      supabase.removeChannel(ch);
    };
  }, [qc]);
}

export const acceptedQty = (o: Order) =>
  o.order_items.filter((i) => i.status === "accepted").reduce((s, i) => s + Number(i.quantity_kg), 0);

export const acceptedValue = (o: Order) =>
  o.order_items
    .filter((i) => i.status === "accepted")
    .reduce((s, i) => s + Number(i.quantity_kg) * Number(i.price_per_kg), 0);

export const pickupLocations = (o: Order) =>
  Array.from(
    new Set(o.order_items.filter((i) => i.status !== "rejected").map((i) => i.crops?.location).filter(Boolean)),
  ) as string[];

export const inr = (n: number) =>
  "₹" + Math.round(n).toLocaleString("en-IN");

/** Exact unit-rate currency formatter preserving paise when official ₹/quintal ÷ 100 or ÷ 1000 yields decimals. */
export const inrExact = (n: number) =>
  "₹" +
  Number(n).toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });

export const kg = (n: number) => `${Number(n).toLocaleString("en-IN")} kg`;

export const orderNo = (o: { order_no: number }) => `PO #${1000 + o.order_no}`;
export const transportRequestNo = (r: { request_no: number }) => `TR #${2000 + r.request_no}`;

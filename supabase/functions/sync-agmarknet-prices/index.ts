// Independent Supabase Edge Function for scheduled daily AGMARKNET / data.gov.in price ingestion.
// Deploy with: supabase functions deploy sync-agmarknet-prices
// Set secret:  supabase secrets set DATA_GOV_API_KEY=<your-data-gov-in-api-key>
// Schedule via Supabase pg_cron or Cron Jobs daily at 07:00 IST.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DATASET_ID = "9ef84268-d588-465a-a308-a864a43d0070";
const SOURCE_URL =
  "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi";
const OGD_ENDPOINT = `https://api.data.gov.in/resource/${DATASET_ID}`;

function quintalToKg(val: unknown): number | null {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round((n / 100) * 100) / 100;
}

function parseArrivalDate(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(apmc|market|yard|sub-yard|sub yard|rmc|mandi|krishi|main)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

Deno.serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const apiKey = Deno.env.get("DATA_GOV_API_KEY")?.trim();
  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json(
      { status: "error", message: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" },
      { status: 500 },
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (!apiKey) {
    await admin.from("market_price_sync_logs").insert({
      dataset_id: DATASET_ID,
      source_url: SOURCE_URL,
      status: "missing_key",
      error_message: "DATA_GOV_API_KEY secret is not configured on Supabase Edge Function.",
    });
    return Response.json(
      {
        status: "missing_key",
        message: "DATA_GOV_API_KEY secret is required from https://data.gov.in",
      },
      { status: 400 },
    );
  }

  const { data: markets, error: marketErr } = await admin
    .from("markets")
    .select("id, name, district, agmarknet_aliases")
    .eq("is_demo", false);

  if (marketErr || !markets) {
    return Response.json({ status: "error", message: marketErr?.message ?? "Failed to load markets" }, { status: 500 });
  }

  const records: Array<Record<string, string>> = [];
  for (let page = 0; page < 10; page++) {
    const url = new URL(OGD_ENDPOINT);
    url.searchParams.set("api-key", apiKey);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "500");
    url.searchParams.set("offset", String(page * 500));
    url.searchParams.set("filters[state]", "Karnataka");

    const res = await fetch(url.toString());
    if (!res.ok) {
      return Response.json({ status: "error", message: `OGD API HTTP ${res.status}` }, { status: 502 });
    }
    const json = await res.json();
    const batch = Array.isArray(json.records) ? json.records : [];
    records.push(...batch);
    if (batch.length < 500) break;
  }

  const dedup = new Map<string, Record<string, unknown>>();
  const unmatched = new Set<string>();
  let latestArrival: string | null = null;
  const nowIso = new Date().toISOString();

  for (const rec of records) {
    const mNorm = norm(rec.market ?? "");
    const modalKg = quintalToKg(rec.modal_price);
    const priceDate = parseArrivalDate(rec.arrival_date);
    const commodity = (rec.commodity ?? "").trim();
    if (!mNorm || modalKg === null || !priceDate || !commodity) continue;

    const matched = markets.find((m) =>
      (m.agmarknet_aliases ?? []).some((a: string) => norm(a) === mNorm) || norm(m.name) === mNorm,
    );
    if (!matched) {
      unmatched.add(`${rec.market} (${rec.district ?? "Karnataka"})`);
      continue;
    }

    const variety = (rec.variety ?? "").trim();
    const grade = (rec.grade ?? "").trim();
    const key = `${matched.id}|${commodity.toLowerCase()}|${variety.toLowerCase()}|${grade.toLowerCase()}|${priceDate}`;

    dedup.set(key, {
      market_id: matched.id,
      crop_name: commodity,
      commodity,
      variety,
      grade,
      state: "Karnataka",
      district: matched.district,
      market_name: matched.name,
      modal_price_per_kg: modalKg,
      min_price_per_kg: quintalToKg(rec.min_price),
      max_price_per_kg: quintalToKg(rec.max_price),
      price_date: priceDate,
      source: "AGMARKNET · data.gov.in",
      dataset_id: DATASET_ID,
      source_url: SOURCE_URL,
      last_updated_at: nowIso,
    });

    if (!latestArrival || priceDate > latestArrival) latestArrival = priceDate;
  }

  const rows = Array.from(dedup.values());
  let upserted = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const { data: cnt, error } = await admin.rpc("upsert_official_market_prices", { _rows: chunk });
    if (!error && typeof cnt === "number") upserted += cnt;
  }

  await admin.from("market_price_sync_logs").insert({
    dataset_id: DATASET_ID,
    source_url: SOURCE_URL,
    status: "success",
    records_fetched: records.length,
    records_upserted: upserted,
    unmatched_markets: Array.from(unmatched).slice(0, 50),
    latest_arrival_date: latestArrival,
    synced_at: nowIso,
  });

  return Response.json({
    status: "success",
    recordsFetched: records.length,
    recordsUpserted: upserted,
    latestArrivalDate: latestArrival,
    unmatchedMarkets: Array.from(unmatched),
  });
});

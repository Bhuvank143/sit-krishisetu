/**
 * Administrator / Developer CLI for importing official KRAMA DateWiseReport (.xls)
 * or data.gov.in CSV exports directly into Supabase without UI scraping.
 *
 * Usage:
 *   node scripts/import-krama-export.mjs path/to/DateWiseReport.xls [CommodityHint] [MarketHint]
 */
import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const filePath = process.argv[2];
const commodityHint = process.argv[3] || "";
const marketHint = process.argv[4] || "";

if (!filePath) {
  console.error("Usage: node scripts/import-krama-export.mjs <export-file.xls|csv> [commodityHint] [marketHint]");
  process.exit(1);
}

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.");
  process.exit(1);
}

const content = await readFile(resolve(process.cwd(), filePath), "utf8");
const tsImport = await import("../src/lib/krama-importer.ts").catch(() => null);
if (!tsImport?.parseOfficialMarketExport) {
  console.error("Run via Vite/tsx (e.g. `npx tsx scripts/import-krama-export.mjs ...`) so TS imports resolve.");
  process.exit(1);
}

const parsed = tsImport.parseOfficialMarketExport(content, {
  sourceKind: "krama_export",
  ...(commodityHint ? { commodityHint } : {}),
  ...(marketHint ? { marketHint } : {}),
});

console.log(`Parsed ${parsed.totalRows} row(s): ${parsed.validRecords.length} valid, ${parsed.rejectedRows.length} rejected.`);
if (parsed.validRecords.length === 0) process.exit(0);

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: markets } = await supabase.from("markets").select("id, slug").eq("is_demo", false);
const idBySlug = new Map((markets || []).map((m) => [m.slug, m.id]));

const rows = parsed.validRecords
  .filter((r) => idBySlug.has(r.marketSlug))
  .map((r) => ({
    market_id: idBySlug.get(r.marketSlug),
    crop_name: r.cropName,
    commodity: r.commodity,
    variety: r.variety,
    grade: r.grade,
    state: r.state,
    district: r.district,
    market_name: r.marketName,
    modal_price_per_kg: r.modalPricePerKg,
    min_price_per_kg: r.minPricePerKg,
    max_price_per_kg: r.maxPricePerKg,
    unit: r.unit,
    original_unit: r.originalUnit,
    original_min_price: r.originalMinPrice,
    original_max_price: r.originalMaxPrice,
    original_modal_price: r.originalModalPrice,
    raw_modal_quintal: r.rawModalQuintal ?? null,
    arrivals_qty: r.arrivalsQty ?? null,
    arrivals_unit: r.arrivalsUnit ?? null,
    reporting_type: r.reportingType,
    price_date: r.priceDate,
    source: r.source,
    dataset_id: r.datasetId,
    source_url: r.sourceUrl,
    last_updated_at: r.fetchedAt,
  }));

const { data: upserted, error } = await supabase.rpc("upsert_official_market_prices", { _rows: rows });
if (error) {
  console.error("Failed to upsert official KRAMA prices:", error.message);
  process.exit(1);
}

await supabase.from("market_price_import_logs").insert({
  source: parsed.validRecords[0]?.source || "KRAMA · Dept. of Agricultural Marketing, GoK",
  dataset_id: parsed.validRecords[0]?.datasetId || "krama-gok-datewise-export",
  filename: basename(filePath),
  reporting_type: "official_export",
  records_total: parsed.totalRows,
  records_valid: parsed.validRecords.length,
  records_rejected: parsed.rejectedRows.length,
  rejected_reasons: parsed.rejectedRows,
  latest_reporting_date: parsed.latestReportingDate,
});

console.log(`Committed ${upserted} KRAMA official records into Supabase (latest date: ${parsed.latestReportingDate}).`);

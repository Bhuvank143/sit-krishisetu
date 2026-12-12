import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { AgmarknetSyncSummary } from "@/lib/agmarknet.server";
import type { Database } from "@/integrations/supabase/types";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import {
  KRAMA_DATEWISE_SOURCE_URL,
  parseOfficialMarketExport,
  type OfficialImportOptions,
} from "@/lib/krama-importer";
import { OFFICIAL_OGD_SOURCE_URL } from "@/lib/pricing";

async function authenticateRequest(requireAdmin: boolean): Promise<{ userId: string | null }> {
  if (isLocalDemoEnabled()) {
    return { userId: requireAdmin ? "demo-admin-001" : "demo-farmer-001" };
  }
  const SUPABASE_URL = process.env["SUPABASE_URL"];
  const SUPABASE_PUBLISHABLE_KEY = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Unauthorized: Supabase credentials are not configured.");
  }
  const request = getRequest();
  const authHeader = request?.headers?.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new Error("Unauthorized: Missing bearer token.");
  }
  const token = authHeader.slice(7);
  if (!token || token.split(".").length !== 3) {
    throw new Error("Unauthorized: Invalid token.");
  }
  const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
      },
    },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  const sub = data?.claims?.sub;
  if (error || !sub) {
    throw new Error("Unauthorized: Invalid token.");
  }
  if (requireAdmin) {
    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: sub,
      _role: "admin",
    });
    if (roleErr || !isAdmin) {
      throw new Error("Forbidden: Only administrators can import official market price datasets.");
    }
  }
  return { userId: sub };
}

const requireAuthOrLocalDev = createMiddleware({ type: "function" }).server(async ({ next }) => {
  await authenticateRequest(false);
  return next();
});

const requireAdminOrLocalDev = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const ctx = await authenticateRequest(true);
  return next({ context: ctx });
});

/**
 * Central backend market-price feed sync:
 * - data.gov.in Current Daily Price (`9ef84268-d588-465a-a308-a864a43d0070`)
 * - data.gov.in Variety-wise Daily Market Price (`35985678-0d79-46b4-9ed6-6f13308a1d24`)
 * - CEDA Ashoka University AGMARKNET API v1 (secondary)
 * - Authorized ReMS UMP feed (only when REMSL_API_TOKEN & REMSL_API_BASE_URL are provisioned)
 */
export const syncOfficialAgmarknet = createServerFn({ method: "POST" })
  .middleware([requireAuthOrLocalDev])
  .inputValidator((input?: { force?: boolean; district?: string; commodity?: string }) => ({
    force: Boolean(input?.force),
    district: input?.district ? String(input.district).trim().slice(0, 60) : undefined,
    commodity: input?.commodity ? String(input.commodity).trim().slice(0, 60) : undefined,
  }))
  .handler(async ({ data }): Promise<AgmarknetSyncSummary> => {
    const { syncOfficialAgmarknetPrices } = await import("@/lib/agmarknet.server");
    return syncOfficialAgmarknetPrices(data);
  });

export type AdminImportPayload = {
  fileName: string;
  fileContent: string;
  sourceKind: "krama_export" | "agmarknet_csv";
  commodityHint?: string;
  marketHint?: string;
  districtHint?: string;
};

function normalizeImportInput(input: AdminImportPayload): AdminImportPayload {
  const fileContent = String(input?.fileContent ?? "");
  const fileName = String(input?.fileName ?? "official-export.xls").trim().slice(0, 140);
  if (!fileContent.trim() || fileContent.length > 5_000_000) {
    throw new Error("Please upload a valid official KRAMA Excel/CSV export (max 5 MB).");
  }
  const sourceKind =
    input?.sourceKind === "agmarknet_csv" ? "agmarknet_csv" : "krama_export";
  return {
    fileName,
    fileContent,
    sourceKind,
    ...(input?.commodityHint?.trim() ? { commodityHint: input.commodityHint.trim().slice(0, 80) } : {}),
    ...(input?.marketHint?.trim() ? { marketHint: input.marketHint.trim().slice(0, 80) } : {}),
    ...(input?.districtHint?.trim() ? { districtHint: input.districtHint.trim().slice(0, 80) } : {}),
  };
}

function buildImportOpts(data: AdminImportPayload): OfficialImportOptions {
  return {
    sourceKind: data.sourceKind,
    ...(data.commodityHint ? { commodityHint: data.commodityHint } : {}),
    ...(data.marketHint ? { marketHint: data.marketHint } : {}),
    ...(data.districtHint ? { districtHint: data.districtHint } : {}),
  };
}

/**
 * Admin-only dry-run validation preview for KRAMA DateWiseReport (.xls) or data.gov.in CSV.
 */
export const adminPreviewOfficialImport = createServerFn({ method: "POST" })
  .middleware([requireAdminOrLocalDev])
  .inputValidator(normalizeImportInput)
  .handler(async ({ data }) => {
    return parseOfficialMarketExport(data.fileContent, buildImportOpts(data));
  });

/**
 * Admin-only validated commit into official `market_prices` history & audit log.
 * Preserves historical reporting dates and never labels file imports as "live".
 */
export const adminCommitOfficialImport = createServerFn({ method: "POST" })
  .middleware([requireAdminOrLocalDev])
  .inputValidator(normalizeImportInput)
  .handler(async ({ data, context }) => {
    const parsed = parseOfficialMarketExport(data.fileContent, buildImportOpts(data));
    const { persistNormalizedPrices, recordAdminImportLog } = await import(
      "@/lib/agmarknet.server"
    );

    const isKrama = data.sourceKind === "krama_export";
    const meta = {
      datasetId:
        parsed.validRecords[0]?.datasetId ??
        (isKrama ? "krama-gok-datewise-export" : "agmarknet-permitted-csv"),
      sourceUrl:
        parsed.validRecords[0]?.sourceUrl ??
        (isKrama ? KRAMA_DATEWISE_SOURCE_URL : OFFICIAL_OGD_SOURCE_URL),
      source:
        parsed.validRecords[0]?.source ??
        (isKrama
          ? "KRAMA · Dept. of Agricultural Marketing, GoK"
          : "AGMARKNET · data.gov.in (Official CSV)"),
    };

    const upserted =
      parsed.validRecords.length > 0
        ? await persistNormalizedPrices(parsed.validRecords, {
            datasetId: meta.datasetId,
            sourceUrl: meta.sourceUrl,
            fetchedCount: parsed.totalRows,
            unmatchedMarkets: parsed.unmatchedMarkets,
            latestArrivalDate: parsed.latestReportingDate,
          })
        : 0;

    await recordAdminImportLog({
      importedBy: context.userId,
      source: meta.source,
      datasetId: meta.datasetId,
      filename: data.fileName,
      reportingType: "official_export",
      recordsTotal: parsed.totalRows,
      recordsValid: parsed.validRecords.length,
      recordsRejected: parsed.rejectedRows.length,
      rejectedReasons: parsed.rejectedRows.map((r) => ({
        rowNumber: r.rowNumber,
        reason: r.reason,
        rawMarket: r.rawMarket,
        rawCommodity: r.rawCommodity,
      })),
      latestReportingDate: parsed.latestReportingDate,
    });

    return {
      status: parsed.validRecords.length > 0 ? ("success" as const) : ("empty" as const),
      fileName: data.fileName,
      source: meta.source,
      reportingType: "official_export" as const,
      format: parsed.format,
      totalRows: parsed.totalRows,
      validCount: parsed.validRecords.length,
      rejectedCount: parsed.rejectedRows.length,
      rejectedRows: parsed.rejectedRows,
      distinctDates: parsed.distinctDates,
      latestArrivalDate: parsed.latestReportingDate,
      recordsUpserted: upserted,
      unmatchedMarkets: parsed.unmatchedMarkets,
      records: parsed.validRecords,
      message:
        parsed.validRecords.length > 0
          ? `Imported ${parsed.validRecords.length} validated record(s) from ${data.fileName} (${parsed.distinctDates.length} reporting date(s), ${parsed.rejectedRows.length} rejected).`
          : `No valid official records imported from ${data.fileName} (${parsed.rejectedRows.length} row(s) rejected).`,
    };
  });

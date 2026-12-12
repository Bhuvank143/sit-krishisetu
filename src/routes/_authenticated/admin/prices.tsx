import { useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { PageTitle, Panel } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SourceSyncDiagnostic } from "@/lib/agmarknet.server";
import {
  inr,
  marketPricesQuery,
  marketsQuery,
  priceImportLogsQuery,
  priceSyncLogsQuery,
} from "@/lib/data";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import {
  addDemoImportLog,
  importVerifiedKramaTumakuruBundle,
  setDemoOfficialPrices,
} from "@/lib/demo/store";
import type { OfficialImportParseResult } from "@/lib/krama-importer";
import {
  adminCommitOfficialImport,
  adminPreviewOfficialImport,
  syncOfficialAgmarknet,
} from "@/lib/prices.functions";
import {
  formatReportingTypeLabel,
  formatUnitSuffix,
  KARNATAKA_COMMODITIES,
} from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/prices")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(marketsQuery),
      context.queryClient.ensureQueryData(marketPricesQuery),
      context.queryClient.ensureQueryData(priceSyncLogsQuery),
      context.queryClient.ensureQueryData(priceImportLogsQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Official Price Ingestion — Admin · KrishiSetu" },
      {
        name: "description",
        content:
          "Administrator-only official KRAMA Excel/CSV import, validation, unit normalization, and multi-source market feed monitor.",
      },
    ],
  }),
  component: AdminPricesPage,
});

function formatDate(iso: string): string {
  const dt = new Date(`${iso}T00:00:00`);
  return Number.isNaN(dt.getTime())
    ? iso
    : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function AdminPricesPage() {
  const { me } = Route.useRouteContext();
  const qc = useQueryClient();
  const demo = isLocalDemoEnabled();

  const { data: markets } = useSuspenseQuery(marketsQuery);
  const { data: prices } = useSuspenseQuery(marketPricesQuery);
  const { data: importLogs } = useSuspenseQuery(priceImportLogsQuery);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sourceKind, setSourceKind] = useState<"krama_export" | "agmarknet_csv">("krama_export");
  const [fileName, setFileName] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [commodityHint, setCommodityHint] = useState("");
  const [marketHint, setMarketHint] = useState("");
  const [districtHint, setDistrictHint] = useState("");
  const [preview, setPreview] = useState<OfficialImportParseResult | null>(null);
  const [syncDiagnostics, setSyncDiagnostics] = useState<SourceSyncDiagnostic[]>([]);
  const [syncSummaryMsg, setSyncSummaryMsg] = useState<string | null>(null);

  const previewFn = useServerFn(adminPreviewOfficialImport);
  const commitFn = useServerFn(adminCommitOfficialImport);
  const syncFn = useServerFn(syncOfficialAgmarknet);

  const previewMutation = useMutation({
    mutationFn: () =>
      previewFn({
        data: {
          fileName: fileName || "KRAMA_DateWiseReport.xls",
          fileContent,
          sourceKind,
          ...(commodityHint.trim() ? { commodityHint: commodityHint.trim() } : {}),
          ...(marketHint.trim() ? { marketHint: marketHint.trim() } : {}),
          ...(districtHint.trim() ? { districtHint: districtHint.trim() } : {}),
        },
      }),
    onSuccess: (res) => {
      setPreview(res);
      if (res.validRecords.length === 0) {
        toast.warning(`Validated ${res.totalRows} row(s), but 0 valid records passed rules.`);
      } else {
        toast.success(
          `Validated ${res.validRecords.length} record(s) across ${res.distinctDates.length} date(s); ${res.rejectedRows.length} rejected.`,
        );
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not validate uploaded file.");
    },
  });

  const commitMutation = useMutation({
    mutationFn: () =>
      commitFn({
        data: {
          fileName: fileName || "KRAMA_DateWiseReport.xls",
          fileContent,
          sourceKind,
          ...(commodityHint.trim() ? { commodityHint: commodityHint.trim() } : {}),
          ...(marketHint.trim() ? { marketHint: marketHint.trim() } : {}),
          ...(districtHint.trim() ? { districtHint: districtHint.trim() } : {}),
        },
      }),
    onSuccess: (res) => {
      if (demo) {
        if (res.records.length > 0) {
          setDemoOfficialPrices(res.records);
        }
        addDemoImportLog({
          imported_by: me.userId,
          source: res.source,
          dataset_id: res.records[0]?.datasetId ?? "krama-gok-datewise-export",
          filename: res.fileName,
          reporting_type: res.reportingType,
          records_total: res.totalRows,
          records_valid: res.validCount,
          records_rejected: res.rejectedCount,
          rejected_reasons: res.rejectedRows.map((r) => ({
            rowNumber: r.rowNumber,
            reason: r.reason,
            rawMarket: r.rawMarket,
            rawCommodity: r.rawCommodity,
          })),
          latest_reporting_date: res.latestArrivalDate,
        });
      }
      qc.invalidateQueries({ queryKey: ["market_prices"] });
      qc.invalidateQueries({ queryKey: ["market_price_import_logs"] });
      qc.invalidateQueries({ queryKey: ["crop_reference"] });
      setPreview(null);
      setFileName("");
      setFileContent("");
      if (res.status === "success") toast.success(res.message);
      else toast.warning(res.message);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Import commit failed.");
    },
  });

  const feedSyncMutation = useMutation({
    mutationFn: () => syncFn({ data: { force: true } }),
    onSuccess: (res) => {
      setSyncDiagnostics(res.sources ?? []);
      setSyncSummaryMsg(res.message);
      if (demo && res.records.length > 0) {
        setDemoOfficialPrices(res.records);
      }
      qc.invalidateQueries({ queryKey: ["market_prices"] });
      qc.invalidateQueries({ queryKey: ["market_price_sync_logs"] });
      if (res.status === "success") toast.success(res.message);
      else toast.info(res.message);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Backend feed check failed.");
    },
  });

  const stats = useMemo(() => {
    const official = prices.filter((p) => !p.is_demo);
    const marketsCovered = new Set(official.map((p) => p.market_id)).size;
    const dates = Array.from(new Set(official.map((p) => p.price_date))).sort((a, b) =>
      b.localeCompare(a),
    );
    return {
      totalOfficial: official.length,
      marketsCovered,
      distinctDates: dates.length,
      latestDate: dates[0] ?? null,
    };
  }, [prices]);

  return (
    <div className="space-y-6">
      <PageTitle
        title="Official Market Price Ingestion (Admin Only)"
        subtitle="Validate and publish KRAMA official Excel/CSV exports, or check authorized AGMARKNET & ReMS feeds. Farmers never upload price files or keys."
        action={
          <Button
            variant="outline"
            onClick={() => feedSyncMutation.mutate()}
            disabled={feedSyncMutation.isPending}
          >
            <RefreshCw
              className={cn("mr-1.5 h-4 w-4", feedSyncMutation.isPending && "animate-spin")}
            />
            Check Official API Feeds
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="panel p-4">
          <div className="text-xs text-muted-foreground">Stored Official Records</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-primary">
            {stats.totalOfficial}
          </div>
        </div>
        <div className="panel p-4">
          <div className="text-xs text-muted-foreground">Markets with Verified Data</div>
          <div className="mt-1 font-display text-2xl font-extrabold">
            {stats.marketsCovered} / {markets.filter((m) => !m.is_demo).length}
          </div>
        </div>
        <div className="panel p-4">
          <div className="text-xs text-muted-foreground">Historical Dates Preserved</div>
          <div className="mt-1 font-display text-2xl font-extrabold">{stats.distinctDates}</div>
        </div>
        <div className="panel p-4">
          <div className="text-xs text-muted-foreground">Latest Reporting Date</div>
          <div className="mt-1 font-display text-lg font-bold">
            {stats.latestDate ? formatDate(stats.latestDate) : "No official data yet"}
          </div>
        </div>
      </div>

      {/* Central Backend API Feed Diagnostics */}
      {(syncSummaryMsg || syncDiagnostics.length > 0) && (
        <Panel title="Central Backend API Feed Status">
          <div className="space-y-3 text-xs">
            {syncSummaryMsg && <p className="text-muted-foreground">{syncSummaryMsg}</p>}
            {syncDiagnostics.length > 0 && (
              <div className="grid gap-2 md:grid-cols-2">
                {syncDiagnostics.map((s) => (
                  <div key={s.id} className="rounded-lg border bg-card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{s.name}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                          s.status === "success"
                            ? "bg-tint-green text-tint-green-fg"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {s.status}
                        {s.httpStatus ? ` (${s.httpStatus})` : ""}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{s.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Panel>
      )}

      {/* KRAMA / AGMARKNET Official Import Workbench */}
      <Panel
        title="Import Official KRAMA Excel (.xls) or AGMARKNET CSV"
        action={
          <span className="inline-flex items-center gap-1 rounded-full bg-tint-green px-2.5 py-0.5 text-[11px] font-semibold text-tint-green-fg">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Validation Enforced
          </span>
        }
      >
        <div className="space-y-4">
          {demo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
              <span>
                Need to reload or inspect the official verified December 2026 Tumakuru KRAMA DateWiseReport export?
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const { added } = importVerifiedKramaTumakuruBundle();
                  qc.invalidateQueries({ queryKey: ["market_prices"] });
                  qc.invalidateQueries({ queryKey: ["market_price_import_logs"] });
                  qc.invalidateQueries({ queryKey: ["crop_reference"] });
                  toast.success(
                    `Imported ${added.length} verified December 2026 KRAMA Tumakuru record(s).`,
                  );
                }}
              >
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                Load Verified KRAMA Dec 2026 Export
              </Button>
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1">
              <Label className="text-xs">Official Source Type</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm"
                value={sourceKind}
                onChange={(e) =>
                  setSourceKind(
                    e.target.value === "agmarknet_csv" ? "agmarknet_csv" : "krama_export",
                  )
                }
              >
                <option value="krama_export">KRAMA DateWiseReport Export (.xls / XML / CSV)</option>
                <option value="agmarknet_csv">data.gov.in / AGMARKNET Official CSV</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Commodity Hint (optional for single-crop KRAMA .xls)</Label>
              <Input
                list="admin-crop-hints"
                placeholder="e.g. Copra, Coconut (Per 1000)"
                value={commodityHint}
                onChange={(e) => setCommodityHint(e.target.value)}
              />
              <datalist id="admin-crop-hints">
                {[...KARNATAKA_COMMODITIES, "Coconut (Per 1000)"].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Market Hint (if omitted in rows)</Label>
              <Input
                placeholder="e.g. Tiptur, Gubbi"
                value={marketHint}
                onChange={(e) => setMarketHint(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">District Hint (optional)</Label>
              <Input
                placeholder="e.g. Tumakuru"
                value={districtHint}
                onChange={(e) => setDistrictHint(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xls,.xml,.csv,.tsv,text/csv,application/vnd.ms-excel"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setFileName(file.name);
                setPreview(null);
                file.text().then((txt) => setFileContent(txt));
              }}
            />
            <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="mr-1.5 h-4 w-4" />
              Choose KRAMA .xls / Official CSV
            </Button>
            {fileName && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-xs font-medium">
                <FileSpreadsheet className="h-3.5 w-3.5 text-primary" />
                {fileName} ({Math.round(fileContent.length / 1024)} KB)
              </span>
            )}
            <Button
              type="button"
              disabled={!fileContent.trim() || previewMutation.isPending}
              onClick={() => previewMutation.mutate()}
            >
              {previewMutation.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Validate & Preview
            </Button>
            {preview && preview.validRecords.length > 0 && (
              <Button
                type="button"
                variant="default"
                disabled={commitMutation.isPending}
                onClick={() => commitMutation.mutate()}
              >
                {commitMutation.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Commit {preview.validRecords.length} Valid Record(s)
              </Button>
            )}
          </div>

          {preview && (
            <div className="space-y-4 rounded-xl border bg-muted/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-semibold text-tint-green-fg">
                    <CheckCircle2 className="h-4 w-4" />
                    Valid: {preview.validRecords.length} / {preview.totalRows}
                  </span>
                  {preview.rejectedRows.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                      <AlertTriangle className="h-4 w-4" />
                      Rejected: {preview.rejectedRows.length}
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    Format: <b>{preview.format}</b> · Dates: {preview.distinctDates.length}
                  </span>
                </div>
                <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium">
                  Stored as Official Export (never labeled Live)
                </span>
              </div>

              {preview.validRecords.length > 0 && (
                <div className="max-h-72 overflow-auto rounded-lg border bg-card">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-muted/50 text-muted-foreground">
                      <tr>
                        <th className="px-2.5 py-2">Market</th>
                        <th className="px-2.5 py-2">Date</th>
                        <th className="px-2.5 py-2">Commodity (Variety)</th>
                        <th className="px-2.5 py-2">Arrivals</th>
                        <th className="px-2.5 py-2">Original Price</th>
                        <th className="px-2.5 py-2">Normalized</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {preview.validRecords.slice(0, 50).map((r) => (
                        <tr key={`${r.marketSlug}-${r.cropName}-${r.variety}-${r.priceDate}`}>
                          <td className="px-2.5 py-1.5 font-medium">{r.marketName}</td>
                          <td className="px-2.5 py-1.5">{formatDate(r.priceDate)}</td>
                          <td className="px-2.5 py-1.5">
                            {r.cropName}
                            {r.variety ? ` (${r.variety})` : ""}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {r.arrivalsQty != null
                              ? `${r.arrivalsQty.toLocaleString("en-IN")} ${r.arrivalsUnit ?? ""}`
                              : "—"}
                          </td>
                          <td className="px-2.5 py-1.5">
                            ₹{r.originalModalPrice.toLocaleString("en-IN")} {r.originalUnit}
                          </td>
                          <td className="px-2.5 py-1.5 font-bold text-primary">
                            {inr(r.modalPricePerKg)}
                            {formatUnitSuffix(r.unit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {preview.rejectedRows.length > 0 && (
                <div className="space-y-1.5 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs">
                  <div className="font-semibold text-destructive">
                    Rejected Rows ({preview.rejectedRows.length})
                  </div>
                  <ul className="max-h-40 space-y-1 overflow-y-auto text-muted-foreground">
                    {preview.rejectedRows.slice(0, 30).map((r) => (
                      <li key={`${r.rowNumber}-${r.rawMarket}-${r.rawDate}`}>
                        Row {r.rowNumber} ({r.rawMarket || "?"} / {r.rawCommodity || "?"} /{" "}
                        {r.rawDate || "?"} / Modal={r.rawModal || "?"}):{" "}
                        <b className="text-foreground">{r.reason}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </Panel>

      {/* Latest Persisted Official Records & Audit Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Latest Preserved Historical Prices">
          {prices.filter((p) => !p.is_demo).length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
              <Database className="h-4 w-4" />
              No official records ingested yet. Upload a KRAMA DateWiseReport export or configure API keys on the server.
            </div>
          ) : (
            <div className="max-h-80 overflow-auto rounded-lg border">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-2">Market</th>
                    <th className="px-2.5 py-2">Commodity</th>
                    <th className="px-2.5 py-2">Date</th>
                    <th className="px-2.5 py-2">Modal</th>
                    <th className="px-2.5 py-2">Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {prices
                    .filter((p) => !p.is_demo)
                    .slice(0, 30)
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="px-2.5 py-1.5 font-medium">{p.market_name}</td>
                        <td className="px-2.5 py-1.5">
                          {p.crop_name}
                          {p.variety ? ` (${p.variety})` : ""}
                        </td>
                        <td className="px-2.5 py-1.5">{formatDate(p.price_date)}</td>
                        <td className="px-2.5 py-1.5 font-semibold text-primary">
                          {inr(Number(p.modal_price_per_kg ?? p.price_per_kg))}
                          {formatUnitSuffix(p.unit)}
                        </td>
                        <td className="px-2.5 py-1.5 text-[11px] text-muted-foreground">
                          {formatReportingTypeLabel(p.reporting_type)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Administrator Import Audit Log">
          {importLogs.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
              <History className="h-4 w-4" />
              No official file imports recorded yet.
            </div>
          ) : (
            <ul className="divide-y rounded-lg border text-xs">
              {importLogs.map((log) => (
                <li key={log.id} className="space-y-1 p-3">
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span>{log.filename || log.source}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(log.imported_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    {log.source} · {formatReportingTypeLabel(log.reporting_type)} · Valid{" "}
                    <b className="text-foreground">{log.records_valid}</b>/{log.records_total} · Rejected{" "}
                    <b>{log.records_rejected}</b>
                    {log.latest_reporting_date
                      ? ` · Latest ${formatDate(log.latest_reporting_date)}`
                      : ""}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

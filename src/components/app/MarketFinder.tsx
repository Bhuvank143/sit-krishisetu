import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Loader2, MapPin, RefreshCw, Search, Star, Truck } from "lucide-react";
import { toast } from "sonner";
import { MarketDetailSheet } from "@/components/app/MarketDetailSheet";
import { MarketMap, hasGoogleMapsBrowserKey, type MapMarket } from "@/components/app/MarketMap";
import { MarketPreviewCard } from "@/components/app/MarketPreviewCard";
import { TopMarketsPanel } from "@/components/app/TopMarketsPanel";
import { TransportMatchPanel } from "@/components/app/TransportMatchPanel";
import { Panel } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  cropsQuery,
  demandsQuery,
  inrExact,
  kg,
  marketPricesQuery,
  marketsQuery,
  priceSyncLogsQuery,
  profilesQuery,
  transportGroupsQuery,
  vehiclesQuery,
  type Crop,
  type Market,
  type MarketPrice,
} from "@/lib/data";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { setDemoOfficialPrices } from "@/lib/demo/store";
import { demoGeocodePlace, demoGetMarketPlaceInfo, demoGetRoute } from "@/lib/demo/fallbacks";
import { approxCoordsForPlace, haversineKm } from "@/lib/geo";
import { geocodePlace, getMarketPlaceInfo, getRoute } from "@/lib/maps.functions";
import { getMarketCropPriceSummary, groupMarketPricesForDisplay } from "@/lib/price-service";
import { canonicalDistrict } from "@/lib/karnataka-markets";
import type { NormalizedAgmarknetPrice, SourceSyncDiagnostic } from "@/lib/agmarknet.server";
import { syncOfficialAgmarknet } from "@/lib/prices.functions";
import {
  formatReportingTypeLabel,
  formatUnitSuffix,
  KARNATAKA_COMMODITIES,
  OFFICIAL_OGD_SOURCE_URL,
} from "@/lib/pricing";
import { cropNamesMatch, type RankedMarketRecommendation } from "@/lib/recommend";
import { matchVehiclesForMarket } from "@/lib/transport-match";
import { cn } from "@/lib/utils";

const selectCls = "h-9 w-full rounded-md border border-input bg-card px-2 text-sm";

const MARKET_TYPE_SHORT: Record<string, string> = {
  apmc: "APMC Yard",
  sub_market_yard: "Sub-Yard",
  private: "Private",
  wholesale: "Wholesale",
};

function formatDate(iso: string): string {
  const dt = new Date(`${iso}T00:00:00`);
  return Number.isNaN(dt.getTime())
    ? iso
    : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** Farmer-side market discovery: individual markets, clustered map, previews, Top-3 recommendations, and transport matching. */
export function MarketFinder({
  userId,
  farmLocation,
  myCropNames,
  myCrops = [],
}: {
  userId?: string;
  farmLocation: string;
  myCropNames: string[];
  myCrops?: Crop[];
}) {
  const qc = useQueryClient();
  const { data: markets } = useSuspenseQuery(marketsQuery);
  const { data: prices } = useSuspenseQuery(marketPricesQuery);
  const { data: syncLogs } = useSuspenseQuery(priceSyncLogsQuery);
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const { data: demands } = useSuspenseQuery(demandsQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const { data: transportGroups } = useSuspenseQuery(transportGroupsQuery);
  const { data: allCrops } = useSuspenseQuery(cropsQuery);

  const farmerCrops = useMemo(
    () => (myCrops.length > 0 ? myCrops : userId ? allCrops.filter((c) => c.farmer_id === userId) : []),
    [myCrops, allCrops, userId],
  );
  const activeListed = farmerCrops.find((c) => c.status === "listed");

  const [origin, setOrigin] = useState(farmLocation);
  const demo = isLocalDemoEnabled();

  const cropNames = useMemo(
    () => Array.from(new Set([...KARNATAKA_COMMODITIES, ...prices.map((p) => p.crop_name)])).sort(),
    [prices],
  );
  const defaultCrop = useMemo(() => {
    const originDist = canonicalDistrict(farmLocation || origin || "");
    const myMatch = cropNames.find((c) => {
      if (!myCropNames.some((m) => cropNamesMatch(m, c))) return false;
      if (originDist === "tumakuru") {
        return prices.some(
          (p) =>
            !p.is_demo &&
            canonicalDistrict(p.district ?? "") === "tumakuru" &&
            cropNamesMatch(p.crop_name, c),
        );
      }
      return true;
    });
    if (myMatch) return myMatch;

    // When farm is in Tumakuru (or farmer's listed crops have no official Tumakuru data),
    // default to the Tumakuru KRAMA commodity with the widest yard coverage (e.g. Copra / Arecanut)
    if (originDist === "tumakuru") {
      const firstOfficialTumakuru = cropNames.find((c) =>
        prices.some(
          (p) =>
            !p.is_demo &&
            canonicalDistrict(p.district ?? "") === "tumakuru" &&
            cropNamesMatch(p.crop_name, c),
        ),
      );
      if (firstOfficialTumakuru) return firstOfficialTumakuru;
    }

    const firstAnyPriced = cropNames.find((c) =>
      prices.some((p) => (!p.is_demo || demo) && cropNamesMatch(p.crop_name, c)),
    );
    return firstAnyPriced ?? "Banana";
  }, [cropNames, farmLocation, origin, myCropNames, prices, demo]);

  const [crop, setCrop] = useState(defaultCrop);
  const [district, setDistrict] = useState("");
  const [q, setQ] = useState("");
  const [radiusKm, setRadiusKm] = useState<string>("");
  const [qty, setQty] = useState<number>(activeListed ? Number(activeListed.quantity_kg) : 1000);
  const [selectedCropId, setSelectedCropId] = useState<string | null>(activeListed?.id ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [transportMarketId, setTransportMarketId] = useState<string | null>(null);
  const [panTarget, setPanTarget] = useState<{
    id: string;
    lat: number;
    lng: number;
    seq: number;
  } | null>(null);
  const transportSectionRef = useRef<HTMLDivElement>(null);
  const listItemRefs = useRef<Map<string, HTMLLIElement>>(new Map());

  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [sourceDiagnostics, setSourceDiagnostics] = useState<SourceSyncDiagnostic[]>([]);
  const autoTriedSyncRef = useRef(false);
  const syncFn = useServerFn(syncOfficialAgmarknet);

  function applyImportedRecords(
    records: NormalizedAgmarknetPrice[],
    recordsUpserted: number,
    message: string,
  ) {
    setSyncNotice(message);
    if (demo && records.length > 0) {
      setDemoOfficialPrices(records);
    }
    if (records.length > 0 || recordsUpserted > 0) {
      qc.invalidateQueries({ queryKey: ["market_prices"] });
      qc.invalidateQueries({ queryKey: ["market_price_sync_logs"] });
      qc.invalidateQueries({ queryKey: ["crop_reference"] });
    }
  }

  const syncMutation = useMutation({
    mutationFn: (force: boolean) => syncFn({ data: { force } }),
    onSuccess: (res) => {
      if (Array.isArray(res.sources)) {
        setSourceDiagnostics(res.sources);
      }
      applyImportedRecords(res.records, res.recordsUpserted, res.message);
      if (res.status === "missing_key") {
        // Silent notice in banner when auto-checking; toast only on explicit refresh
      } else if (res.status === "error") {
        toast.error(res.message);
      }
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : "Could not sync official market feeds.";
      setSyncNotice(msg);
    },
  });

  useEffect(() => {
    if (autoTriedSyncRef.current) return;
    autoTriedSyncRef.current = true;
    const todayIso = new Date().toISOString().slice(0, 10);
    if (!prices.some((p) => !p.is_demo && p.price_date === todayIso)) {
      syncMutation.mutate(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const originGeo = useQuery({
    queryKey: ["geocode", origin],
    enabled: origin.trim().length > 1,
    staleTime: Infinity,
    retry: false,
    queryFn: () =>
      demo
        ? demoGeocodePlace(`${origin}, Karnataka`)
        : geocodePlace({ data: { query: `${origin}, Karnataka` } }),
  });
  const from = originGeo.data ?? approxCoordsForPlace(origin || farmLocation);

  // Unified official crop price summary per market (Priority: KRAMA -> AGMARKNET historical -> Indicative fallback)
  const priceSummaryByMarket = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getMarketCropPriceSummary>>();
    for (const m of markets) {
      map.set(
        m.id,
        getMarketCropPriceSummary(prices, m.id, crop, {
          includeIndicativeFallback: demo,
          marketDistrict: m.district,
        }),
      );
    }
    return map;
  }, [markets, prices, crop, demo]);

  const otherCropsByMarket = useMemo(() => {
    const map = new Map<string, ReturnType<typeof groupMarketPricesForDisplay>>();
    for (const m of markets) {
      map.set(
        m.id,
        groupMarketPricesForDisplay(
          prices.filter((p) => p.market_id === m.id),
          "",
          { includeIndicativeFallback: demo, marketDistrict: m.district },
        ),
      );
    }
    return map;
  }, [markets, prices, demo]);

  const summaryFor = (marketId: string) => priceSummaryByMarket.get(marketId);

  const districts = useMemo(
    () => Array.from(new Set(markets.map((m) => m.district))).sort(),
    [markets],
  );

  const maxRadius = radiusKm ? Number(radiusKm) : null;

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return markets
      .filter((m) => {
        if (district && m.district.toLowerCase() !== district.toLowerCase()) return false;
        if (
          needle &&
          !m.name.toLowerCase().includes(needle) &&
          !m.address.toLowerCase().includes(needle) &&
          !(m.taluk ?? "").toLowerCase().includes(needle) &&
          !(m.demand_note ?? "").toLowerCase().includes(needle) &&
          !m.district.toLowerCase().includes(needle)
        ) {
          return false;
        }
        return true;
      })
      .map((m) => {
        const dist = from ? haversineKm(from, m) : null;
        const summary = summaryFor(m.id);
        return {
          m,
          price: summary?.latest ?? undefined,
          previousPrice: summary?.previousReports?.[0] ?? undefined,
          recent: summary?.isRecent ?? false,
          isStale: summary?.isStale ?? false,
          dist,
        };
      })
      .filter((r) => (maxRadius != null && r.dist != null ? r.dist <= maxRadius : true))
      .sort((a, b) => {
        // Priority: 1. Recent official KRAMA/AGMARKNET -> 2. Historical official -> 3. Indicative estimates -> 4. Unreported
        if (crop) {
          const aOff = Boolean(a.price && !a.price.is_demo);
          const bOff = Boolean(b.price && !b.price.is_demo);
          if (aOff !== bOff) return aOff ? -1 : 1;
        }
        if (crop && a.recent !== b.recent) return a.recent ? -1 : 1;
        const aHas = Boolean(a.price);
        const bHas = Boolean(b.price);
        if (crop && aHas !== bHas) return aHas ? -1 : 1;
        if (crop && a.price && b.price) {
          const pDiff =
            Number(b.price.modal_price_per_kg ?? b.price.price_per_kg) -
            Number(a.price.modal_price_per_kg ?? a.price.price_per_kg);
          if (pDiff !== 0) return pDiff;
        }
        return (a.dist ?? 9999) - (b.dist ?? 9999) || a.m.name.localeCompare(b.m.name);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markets, district, q, from, maxRadius, crop, priceSummaryByMarket]);

  const filteredMarkets = useMemo(() => rows.map((r) => r.m), [rows]);
  const filterActive = Boolean(district.trim() || q.trim());

  // Clear stale selections / hover popups whenever the filtered market set or filters change
  useEffect(() => {
    const validIds = new Set(filteredMarkets.map((m) => m.id));
    if (selectedId && !validIds.has(selectedId)) setSelectedId(null);
    if (hoveredId && !validIds.has(hoveredId)) setHoveredId(null);
    if (detailId && !validIds.has(detailId)) setDetailId(null);
    if (transportMarketId && !validIds.has(transportMarketId)) setTransportMarketId(null);
  }, [filteredMarkets, selectedId, hoveredId, detailId, transportMarketId]);

  useEffect(() => {
    setHoveredId(null);
  }, [district, radiusKm, q]);

  const mapMarkets = useMemo<MapMarket[]>(
    () =>
      rows.map(({ m, price }) => ({
        id: m.id,
        name: m.name,
        district: m.district,
        market_type: m.market_type,
        lat: m.lat,
        lng: m.lng,
        hasRecentPrice: crop ? Boolean(price) : true,
        priceLabel:
          crop && price
            ? `${inrExact(Number(price.modal_price_per_kg ?? price.price_per_kg))}${formatUnitSuffix(price.unit)}`
            : null,
      })),
    [rows, crop],
  );

  // Selected & preview markets strictly resolve from the active filtered list — never stale off-filter markets
  const selected = filteredMarkets.find((m) => m.id === selectedId) ?? null;
  const popupMarketId = hoveredId ?? selectedId;
  const previewMarket = !detailId
    ? filteredMarkets.find((m) => m.id === popupMarketId) ?? null
    : null;
  const detailMarket = filteredMarkets.find((m) => m.id === detailId) ?? null;
  const transportMarket =
    markets.find((m) => m.id === (transportMarketId ?? selectedId)) ?? null;

  function triggerMapPan(m: Market) {
    setPanTarget((prev) => ({ id: m.id, lat: m.lat, lng: m.lng, seq: (prev?.seq ?? 0) + 1 }));
  }

  const activeRouteMarket = detailMarket ?? transportMarket ?? selected;
  const route = useQuery({
    queryKey: ["route-market", from?.lat, from?.lng, activeRouteMarket?.id],
    enabled: !!from && !!activeRouteMarket,
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: () =>
      demo
        ? demoGetRoute(
            { lat: from!.lat, lng: from!.lng },
            { lat: activeRouteMarket!.lat, lng: activeRouteMarket!.lng },
          )
        : getRoute({
            data: {
              from: { lat: from!.lat, lng: from!.lng },
              to: { lat: activeRouteMarket!.lat, lng: activeRouteMarket!.lng },
            },
          }),
  });

  const placeTarget = detailMarket ?? previewMarket ?? selected;
  const place = useQuery({
    queryKey: ["market-place", placeTarget?.id],
    enabled: (demo || hasGoogleMapsBrowserKey()) && !!placeTarget,
    staleTime: Infinity,
    retry: false,
    queryFn: () =>
      demo
        ? demoGetMarketPlaceInfo(placeTarget!)
        : getMarketPlaceInfo({ data: { name: placeTarget!.name, district: placeTarget!.district } }),
  });

  const roadDistancesKm = useMemo(() => {
    if (!activeRouteMarket || !route.data?.distanceKm) return {};
    return { [activeRouteMarket.id]: route.data.distanceKm };
  }, [activeRouteMarket, route.data]);

  const selSummary = selected ? summaryFor(selected.id) : undefined;
  const selPrice = selSummary?.latest;
  const detailMatchedVehicles = useMemo(() => {
    if (!detailMarket) return [];
    const resolvedFrom = from ?? { lat: detailMarket.lat, lng: detailMarket.lng };
    return matchVehiclesForMarket({
      vehicles,
      profiles,
      origin: resolvedFrom,
      market: detailMarket,
      quantityKg: qty > 0 ? qty : 500,
      roadRoute: activeRouteMarket?.id === detailMarket.id ? route.data ?? null : null,
    });
  }, [detailMarket, from, vehicles, profiles, qty, activeRouteMarket, route.data]);
  const officialPrices = useMemo(() => prices.filter((p) => !p.is_demo), [prices]);
  const latestOfficialDate = useMemo(
    () =>
      officialPrices.reduce<string | null>(
        (max, p) => (!max || p.price_date > max ? p.price_date : max),
        null,
      ),
    [officialPrices],
  );
  const latestSync = syncLogs[0] ?? null;

  function jumpToTransport(market: Market) {
    setSelectedId(market.id);
    setTransportMarketId(market.id);
    requestAnimationFrame(() => {
      transportSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function handleSelectFromTop3(rec: RankedMarketRecommendation) {
    triggerMapPan(rec.market);
    jumpToTransport(rec.market);
  }

  return (
    <div className="space-y-6">
      {/* Market Map & Directory */}
      <Panel
        title="Find a Market"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {latestOfficialDate ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-tint-green px-2.5 py-0.5 text-[11px] font-semibold text-tint-green-fg">
                <CalendarDays className="h-3 w-3" />
                Latest Report: {formatDate(latestOfficialDate)}
              </span>
            ) : (
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                Awaiting Official Sync
              </span>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                syncMutation.mutate(true, {
                  onSuccess: (res) => {
                    if (res.status === "missing_key") toast.info("No official feed update returned yet.");
                    else if (res.status !== "error") toast.success(res.message);
                  },
                })
              }
              disabled={syncMutation.isPending}
            >
              <RefreshCw
                className={cn("mr-1.5 h-3.5 w-3.5", syncMutation.isPending && "animate-spin")}
              />
              Refresh Official Prices
            </Button>
          </div>
        }
      >
        <div className="mb-3 space-y-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Showing{" "}
              <b className="text-foreground">{rows.filter((r) => !r.m.is_demo).length}</b>{" "}
              verified individual market
              {rows.filter((r) => !r.m.is_demo).length === 1 ? "" : "s"} across Karnataka
              {district ? ` in ${district}` : ""}.
              {latestOfficialDate ? (
                <>
                  {" "}
                  Verified previous official KRAMA reports shown up to{" "}
                  <b className="text-foreground">{formatDate(latestOfficialDate)}</b>{" "}
                  until live AGMARKNET updates (across Tumakuru &amp; nearby Karnataka yards; unreported items display &ldquo;No price recorded&rdquo;).
                </>
              ) : (
                <>
                  {" "}
                  Official daily rates from{" "}
                  <a
                    href={OFFICIAL_OGD_SOURCE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline"
                  >
                    AGMARKNET / KRAMA
                  </a>{" "}
                  {syncNotice
                    ? `— awaiting administrator import or backend feed activation.`
                    : "are awaiting administrator import or backend feed sync."}
                </>
              )}
            </span>
            {latestSync?.synced_at && (
              <span>Last check: {new Date(latestSync.synced_at).toLocaleString("en-IN")}</span>
            )}
          </div>
          {sourceDiagnostics.length > 0 && sourceDiagnostics.some((s) => s.status === "success") && (
            <div className="flex flex-wrap gap-1.5 border-t pt-1.5">
              {sourceDiagnostics
                .filter((s) => s.status === "success")
                .map((s) => (
                  <span
                    key={s.id}
                    title={s.message}
                    className="rounded bg-tint-green px-1.5 py-0.5 text-[10px] font-medium text-tint-green-fg"
                  >
                    {s.name}: {s.recordsNormalized} rec
                    {s.latestArrivalDate ? ` (${formatDate(s.latestArrivalDate)})` : ""}
                  </span>
                ))}
            </div>
          )}
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1">
            <Label className="text-xs">Farm location</Label>
            <Input value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Village or town" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Crop</Label>
            <select
              className={selectCls}
              value={crop}
              onChange={(e) => {
                setCrop(e.target.value);
                setSelectedCropId(null);
              }}
            >
              <option value="">All crops</option>
              {cropNames.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">District</Label>
            <select className={selectCls} value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">All districts ({districts.length})</option>
              {districts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Radius</Label>
            <select className={selectCls} value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)}>
              <option value="">Any distance</option>
              <option value="25">Within 25 km</option>
              <option value="50">Within 50 km</option>
              <option value="100">Within 100 km</option>
              <option value="150">Within 150 km</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Search market</Label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Yard, taluk or name"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              {rows.some((r) => r.price?.unit === "INR/piece")
                ? "Quantity (pieces)"
                : "Quantity (kg)"}
            </Label>
            <Input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value) || 0)} />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
          <ul className="max-h-[28rem] divide-y overflow-y-auto rounded-xl border bg-card">
            {rows.length === 0 && (
              <li className="p-6 text-center text-sm text-muted-foreground">No markets match your filters.</li>
            )}
            {rows.map(({ m, price, previousPrice, isStale, dist }) => {
              const modalVal = price ? Number(price.modal_price_per_kg ?? price.price_per_kg) : null;
              const minVal = price?.min_price_per_kg != null ? Number(price.min_price_per_kg) : null;
              const maxVal = price?.max_price_per_kg != null ? Number(price.max_price_per_kg) : null;
              const prevVal = previousPrice
                ? Number(previousPrice.modal_price_per_kg ?? previousPrice.price_per_kg)
                : null;
              const otherCrops = !price
                ? (otherCropsByMarket.get(m.id) ?? []).slice(0, 3)
                : [];
              return (
                <li
                  key={m.id}
                  ref={(el) => {
                    if (el) listItemRefs.current.set(m.id, el);
                    else listItemRefs.current.delete(m.id);
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(m.id);
                      setHoveredId(null);
                      triggerMapPan(m);
                      setDetailId(m.id);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left text-sm transition-colors",
                      m.id === selectedId ? "bg-accent ring-1 ring-inset ring-primary/40" : "hover:bg-muted/70",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{m.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {MARKET_TYPE_SHORT[m.market_type] ?? m.market_type} · {m.district}
                        {dist != null ? ` · ≈${Math.round(dist)} km` : ""}
                      </span>
                      {price && (
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {price.is_demo ? (
                            <>
                              <span className="mr-1.5 inline-block rounded border border-amber-300 bg-amber-100 px-1 py-0.2 text-[9px] font-bold text-amber-900">
                                INDICATIVE ESTIMATE
                              </span>
                              No official report · Presentation estimate
                            </>
                          ) : (
                            <>
                              Reported: {formatDate(price.price_date)}
                              {price.variety ? ` · ${price.variety}` : ""}
                              {` · ${price.source} (${formatReportingTypeLabel(price.reporting_type)})`}
                              {isStale
                                ? " · Historical (>7d)"
                                : price.price_date === new Date().toISOString().slice(0, 10)
                                  ? " · Today"
                                  : " · Prior date"}
                            </>
                          )}
                        </span>
                      )}
                      {previousPrice && prevVal != null && (
                        <span className="block text-[10px] text-muted-foreground">
                          Prev: {formatDate(previousPrice.price_date)} ({inrExact(prevVal)}
                          {formatUnitSuffix(previousPrice.unit)})
                        </span>
                      )}
                      {!price && otherCrops.length > 0 && (
                        <span className="mt-0.5 block text-[10px] text-primary">
                          Available here:{" "}
                          {otherCrops
                            .map(
                              (g) =>
                                `${g.latest.crop_name} ${inrExact(Number(g.latest.modal_price_per_kg ?? g.latest.price_per_kg))}${formatUnitSuffix(g.latest.unit)}`,
                            )
                            .join(" · ")}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-right">
                      {price && modalVal != null ? (
                        <span className="block whitespace-nowrap font-bold text-primary">
                          {inrExact(modalVal)}
                          {formatUnitSuffix(price.unit)}
                        </span>
                      ) : (
                        <span className="block max-w-28 text-[11px] font-medium leading-tight text-muted-foreground">
                          No price recorded
                        </span>
                      )}
                      {price && minVal != null && maxVal != null && (
                        <span className="block text-[10px] text-muted-foreground">
                          Min {inrExact(minVal)}–Max {inrExact(maxVal)}
                        </span>
                      )}
                      {price?.original_modal_price != null && (
                        <span className="block text-[10px] text-muted-foreground">
                          Orig {price.original_modal_price.toLocaleString("en-IN")} {price.original_unit}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="space-y-3">
            <div className="h-[28rem]">
              <MarketMap
                markets={mapMarkets}
                farmer={from ? { lat: from.lat, lng: from.lng, label: "Your farm" } : null}
                selectedId={selectedId}
                hoveredId={hoveredId}
                routePolyline={route.data?.polyline ?? null}
                filterActive={filterActive}
                radiusKm={maxRadius}
                panTarget={panTarget}
                onHover={setHoveredId}
                onSelect={(id) => {
                  setSelectedId(id);
                  setHoveredId(id);
                  const found = filteredMarkets.find((m) => m.id === id);
                  if (found) triggerMapPan(found);
                  const el = listItemRefs.current.get(id);
                  if (typeof el?.scrollIntoView === "function") {
                    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
                  }
                }}
                overlay={
                  previewMarket && (
                    <MarketPreviewCard
                      market={previewMarket}
                      prices={prices.filter((p) => p.market_id === previewMarket.id)}
                      activeCrop={crop}
                      distanceKm={
                        route.data && activeRouteMarket?.id === previewMarket.id
                          ? route.data.distanceKm
                          : from
                            ? haversineKm(from, previewMarket)
                            : null
                      }
                      isRoadDistance={Boolean(route.data && activeRouteMarket?.id === previewMarket.id)}
                      placeInfo={placeTarget?.id === previewMarket.id ? place.data ?? null : null}
                      onSelectCrop={(nextCrop) => setCrop(nextCrop)}
                      onOpenDetails={() => {
                        setSelectedId(previewMarket.id);
                        setDetailId(previewMarket.id);
                      }}
                      onClose={() => {
                        setHoveredId(null);
                        if (selectedId === previewMarket.id) setSelectedId(null);
                      }}
                    />
                  )
                }
              />
            </div>

            {originGeo.isFetching && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />Locating farm area…
              </p>
            )}

            {selected && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3.5 text-sm">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 font-bold">
                    <span>{selected.name}</span>
                    {selected.rating != null && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        {selected.rating}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />{selected.district}
                    </span>
                    {crop && (
                      selPrice && !selPrice.is_demo && selSummary?.isRecent ? (
                        <span>
                          {crop}:{" "}
                          <b className="text-foreground">
                            {inrExact(Number(selPrice.modal_price_per_kg ?? selPrice.price_per_kg))}
                            {formatUnitSuffix(selPrice.unit)}
                          </b>{" "}
                          ({formatDate(selPrice.price_date)})
                        </span>
                      ) : selPrice && !selPrice.is_demo && selSummary?.isStale ? (
                        <span>
                          {crop}: Last reported{" "}
                          <b className="text-foreground">
                            {inrExact(Number(selPrice.modal_price_per_kg ?? selPrice.price_per_kg))}
                            {formatUnitSuffix(selPrice.unit)}
                          </b>{" "}
                          ({formatDate(selPrice.price_date)}, historical)
                        </span>
                      ) : selPrice && selPrice.is_demo ? (
                        <span>
                          {crop}:{" "}
                          <b className="text-foreground">
                            {inrExact(Number(selPrice.modal_price_per_kg ?? selPrice.price_per_kg))}
                            {formatUnitSuffix(selPrice.unit)}
                          </b>{" "}
                          (Indicative estimate · not official)
                        </span>
                      ) : (
                        <span>{crop}: No price recorded</span>
                      )
                    )}
                    {route.data && activeRouteMarket?.id === selected.id && (
                      <span>
                        {route.data.distanceKm} km · ~{route.data.durationMin} min
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setDetailId(selected.id)}>
                    Details
                  </Button>
                  <Button size="sm" onClick={() => jumpToTransport(selected)}>
                    <Truck className="mr-1.5 h-3.5 w-3.5" />
                    Match transport
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </Panel>

      {/* Top 3 Recommendations */}
      <TopMarketsPanel
        userId={userId ?? ""}
        farmLocation={origin || farmLocation}
        myCrops={farmerCrops}
        markets={markets}
        prices={prices}
        demands={demands}
        vehicles={vehicles}
        activeCropName={crop}
        activeQuantityKg={qty}
        origin={from}
        originLabel={origin || farmLocation}
        roadDistancesKm={roadDistancesKm}
        selectedMarketId={transportMarket?.id ?? selectedId}
        onActiveCropChange={(nextCrop, nextQty, nextCropId) => {
          setCrop(nextCrop);
          setQty(nextQty);
          setSelectedCropId(nextCropId);
        }}
        onInspectMarket={(m) => {
          setSelectedId(m.id);
          setDetailId(m.id);
        }}
        onSelectForTransport={handleSelectFromTop3}
      />

      {/* Transport Matching */}
      <div ref={transportSectionRef} id="transport-matching">
        <TransportMatchPanel
          market={transportMarket}
          cropId={selectedCropId}
          cropName={crop}
          quantityKg={qty}
          origin={from}
          originLabel={origin || farmLocation}
          roadRoute={activeRouteMarket?.id === transportMarket?.id ? route.data ?? null : null}
          vehicles={vehicles}
          profiles={profiles}
          transportGroups={transportGroups}
        />
      </div>

      {/* Market Detail Sheet */}
      <MarketDetailSheet
        market={detailMarket}
        prices={detailMarket ? prices.filter((p) => p.market_id === detailMarket.id) : []}
        activeCrop={crop}
        quantityKg={qty}
        demands={demands}
        matchedVehicles={detailMatchedVehicles}
        route={detailMarket && activeRouteMarket?.id === detailMarket.id ? route.data ?? null : null}
        routeLoading={route.isFetching && activeRouteMarket?.id === detailMarket?.id}
        straightDistanceKm={from && detailMarket ? haversineKm(from, detailMarket) : null}
        placeInfo={detailMarket && placeTarget?.id === detailMarket.id ? place.data : undefined}
        placeLoading={place.isFetching}
        placeError={place.isError ? (place.error as Error).message : null}
        onLoadPlaceInfo={() => void place.refetch()}
        onSelectCrop={(nextCrop) => setCrop(nextCrop)}
        onSelectForTransport={jumpToTransport}
        onOpenChange={(open) => !open && setDetailId(null)}
      />
    </div>
  );
}

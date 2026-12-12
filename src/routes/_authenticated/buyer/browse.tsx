import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Crosshair, Layers, List, Loader2, Map as MapIcon, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle } from "@/components/app/bits";
import { SupplyMap, type SupplyGroup } from "@/components/app/SupplyMap";
import { ListingDetail, ListingThumb, VideoBadge } from "@/components/app/ListingDetail";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { cropsQuery, demandsQuery, inr, kg, profilesQuery, type Crop } from "@/lib/data";
import { EVIDENCE_BUCKET, evidenceQuery, groupEvidence } from "@/lib/evidence";
import { KARNATAKA_DISTRICTS } from "@/lib/districts";
import { haversineKm, precisionLabel } from "@/lib/geo";
import { geocodePlace } from "@/lib/maps.functions";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { demoGeocodePlace } from "@/lib/demo/fallbacks";
import { getDemoEvidenceUrl, runDemoRpc } from "@/lib/demo/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/buyer/browse")({
  validateSearch: (s: Record<string, unknown>): { crop?: string | undefined } => ({ crop: typeof s["crop"] === "string" ? s["crop"] : undefined }),
  loader: ({ context }) => context.queryClient.ensureQueryData(evidenceQuery),
  head: () => ({
    meta: [
      { title: "Browse crops — KrishiSetu" },
      { name: "description", content: "Find farmer supply on the map, inspect crop videos and combine listings into one order." },
      { property: "og:title", content: "Browse crops — KrishiSetu" },
      { property: "og:description", content: "Find farmer supply on the map and combine listings into one order." },
    ],
  }),
  component: Browse,
});

type Sort = "newest" | "price_asc" | "price_desc" | "qty_desc" | "distance";
type Delivery = { lat: number; lng: number; label: string };

const selectCls = "h-9 w-full rounded-md border border-input bg-card px-2 text-sm";
const groupKey = (c: Crop) => `${c.lat!.toFixed(4)},${c.lng!.toFixed(4)}`;

function Browse() {
  const { me } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: crops } = useSuspenseQuery(cropsQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const { data: demands } = useSuspenseQuery(demandsQuery);
  const { data: evidenceRows } = useSuspenseQuery(evidenceQuery);
  const evidence = useMemo(() => groupEvidence(evidenceRows), [evidenceRows]);

  // Filters
  const [q, setQ] = useState(search.crop ?? "");
  const [district, setDistrict] = useState("");
  const [minQty, setMinQty] = useState("");
  const [grade, setGrade] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [videoOnly, setVideoOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("newest");
  const [showFilters, setShowFilters] = useState(false);

  // Delivery destination (kept in memory only — never stored from the browser location)
  const [delivery, setDelivery] = useState(me.profile?.location ?? "");
  const [deliveryDistrict, setDeliveryDistrict] = useState("");
  const [deliveryPoint, setDeliveryPoint] = useState<Delivery | null>(null);
  const [locBusy, setLocBusy] = useState(false);

  // Selection / UI
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapKey, setMapKey] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const listRef = useRef<HTMLUListElement>(null);

  // Aggregation (existing workflow)
  const [sel, setSel] = useState<Record<string, number>>({});
  const [demandId, setDemandId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const listedAll = useMemo(() => crops.filter((c) => c.status === "listed" && c.farmer_id !== me.userId), [crops, me.userId]);
  const grades = useMemo(() => Array.from(new Set(listedAll.map((c) => c.quality))).sort(), [listedAll]);
  const districts = useMemo(
    () => Array.from(new Set([...KARNATAKA_DISTRICTS, ...listedAll.map((c) => c.district).filter(Boolean) as string[]])).sort(),
    [listedAll],
  );

  const distanceOf = (c: Crop) =>
    deliveryPoint && c.lat != null && c.lng != null ? haversineKm({ lat: c.lat, lng: c.lng }, deliveryPoint) : null;

  const results = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const rows = listedAll.filter((c) => {
      if (ql && !c.name.toLowerCase().includes(ql)) return false;
      if (district && c.district !== district) return false;
      if (minQty && Number(c.quantity_kg) < Number(minQty)) return false;
      if (grade && c.quality !== grade) return false;
      if (priceMin && Number(c.price_per_kg) < Number(priceMin)) return false;
      if (priceMax && Number(c.price_per_kg) > Number(priceMax)) return false;
      if (videoOnly && !evidence[c.id]?.video) return false;
      return true;
    });
    const by: Record<Sort, (a: Crop, b: Crop) => number> = {
      newest: (a, b) => b.created_at.localeCompare(a.created_at),
      price_asc: (a, b) => Number(a.price_per_kg) - Number(b.price_per_kg),
      price_desc: (a, b) => Number(b.price_per_kg) - Number(a.price_per_kg),
      qty_desc: (a, b) => Number(b.quantity_kg) - Number(a.quantity_kg),
      distance: (a, b) => (distanceOf(a) ?? Infinity) - (distanceOf(b) ?? Infinity),
    };
    return [...rows].sort(by[sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listedAll, q, district, minQty, grade, priceMin, priceMax, videoOnly, sort, evidence, deliveryPoint]);

  const groups = useMemo<SupplyGroup[]>(() => {
    const m = new Map<string, SupplyGroup>();
    for (const c of results) {
      if (c.lat == null || c.lng == null) continue;
      const k = groupKey(c);
      const g = m.get(k);
      if (g) { g.count++; g.title = `${g.count} listings here`; }
      else m.set(k, { key: k, lat: c.lat, lng: c.lng, count: 1, title: `${c.name} · ${profiles[c.farmer_id]?.display_name || "Farmer"}` });
    }
    return Array.from(m.values());
  }, [results, profiles]);
  const unmapped = results.filter((c) => c.lat == null || c.lng == null).length;

  // Drop selection if it no longer matches filters.
  useEffect(() => {
    if (selectedId && !results.some((c) => c.id === selectedId)) setSelectedId(null);
    if (mapKey && !groups.some((g) => g.key === mapKey)) setMapKey(null);
  }, [results, groups, selectedId, mapKey]);

  // Signed thumbnails for listing photos (one batched request).
  const photoPaths = useMemo(() => results.map((c) => evidence[c.id]?.photo?.storage_path).filter(Boolean).sort() as string[], [results, evidence]);
  const { data: photoUrls = {} } = useQuery({
    queryKey: ["photo-urls", photoPaths],
    enabled: photoPaths.length > 0,
    staleTime: 30 * 60_000,
    queryFn: async () => {
      if (isLocalDemoEnabled()) {
        return Object.fromEntries(
          photoPaths
            .map((p) => [p, getDemoEvidenceUrl(p)])
            .filter((entry): entry is [string, string] => Boolean(entry[1])),
        );
      }
      const { data, error } = await supabase.storage.from(EVIDENCE_BUCKET).createSignedUrls(photoPaths, 60 * 60);
      if (error) throw new Error(error.message);
      return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl])) as Record<string, string>;
    },
  });
  const thumbFor = (c: Crop) => {
    const p = evidence[c.id]?.photo?.storage_path;
    return p ? photoUrls[p] : null;
  };

  function selectListing(c: Crop) {
    setSelectedId(c.id);
    if (c.lat != null && c.lng != null) {
      setMapKey(groupKey(c));
      setView("map");
    } else {
      setMapKey(null);
      toast.info(c.district ? `This listing has no map location — it is in ${c.district} district.` : "This listing has no map location.");
    }
  }

  function selectMarker(key: string | null) {
    setMapKey(key);
    if (!key) return;
    const first = results.find((c) => c.lat != null && c.lng != null && groupKey(c) === key);
    if (first) {
      setSelectedId(first.id);
      requestAnimationFrame(() => listRef.current?.querySelector(`[data-id="${first.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    }
  }

  async function setDeliveryFromText() {
    const qtext = [delivery.trim(), deliveryDistrict, "Karnataka"].filter(Boolean).join(", ");
    if (!delivery.trim() && !deliveryDistrict) { toast.error("Enter a delivery place or choose a district."); return; }
    setLocBusy(true);
    try {
      const g = isLocalDemoEnabled()
        ? demoGeocodePlace(qtext)
        : await geocodePlace({ data: { query: qtext } });
      if (!g) toast.error("Couldn't find that place on the map.");
      else {
        setDeliveryPoint({ lat: g.lat, lng: g.lng, label: g.precision === "district" ? `${deliveryDistrict || g.label} (district)` : g.label });
        if (!delivery.trim()) setDelivery(deliveryDistrict);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Map lookup failed.");
    } finally {
      setLocBusy(false);
    }
  }

  function useBrowserLocation() {
    if (!navigator.geolocation) { toast.error("Location isn't available in this browser."); return; }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setDeliveryPoint({ lat: p.coords.latitude, lng: p.coords.longitude, label: "Your current location" }); setLocBusy(false); },
      () => { toast.error("Location permission was not granted."); setLocBusy(false); },
      { enableHighAccuracy: false, timeout: 15000 },
    );
  }

  const myDemands = demands.filter((d) => d.buyer_id === me.userId && d.status === "open");
  const chosen = crops.filter((c) => sel[c.id] !== undefined);
  const total = chosen.reduce((s, c) => s + (sel[c.id] || 0), 0);
  const value = chosen.reduce((s, c) => s + (sel[c.id] || 0) * Number(c.price_per_kg), 0);

  function toggle(id: string, qty: number) {
    setSel((s) => {
      const n = { ...s };
      if (n[id] !== undefined) delete n[id];
      else n[id] = qty;
      return n;
    });
  }

  async function propose(items: Array<{ crop: Crop; qty: number; pricePerKg?: number | undefined }>) {
    if (!items.length) return;
    if (!delivery.trim()) { toast.error("Enter where the produce should be delivered."); return; }
    setBusy(true);
    const name = Array.from(new Set(items.map((i) => i.crop.name))).join(", ");
    const payload = {
      _crop_name: name,
      _delivery_location: delivery.trim(),
      _demand_id: (demandId || null) as unknown as string,
      _items: items.map((i) => ({
        crop_id: i.crop.id,
        quantity_kg: i.qty,
        price_per_kg: i.pricePerKg ?? Number(i.crop.price_per_kg),
      })),
    };
    const { error } = isLocalDemoEnabled()
      ? runDemoRpc("propose_order", payload)
      : await supabase.rpc("propose_order", payload);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(items.length > 1 ? "Request sent to farmers" : "Offer request sent to the farmer");
    qc.invalidateQueries({ queryKey: ["orders"] });
    navigate({ to: "/buyer/orders" });
  }

  const clearFilters = () => { setQ(""); setDistrict(""); setMinQty(""); setGrade(""); setPriceMin(""); setPriceMax(""); setVideoOnly(false); };
  const activeFilters = [district, minQty, grade, priceMin, priceMax].filter(Boolean).length + (videoOnly ? 1 : 0);

  const detail = detailId ? crops.find((c) => c.id === detailId) ?? null : null;
  const mapGroupListings = mapKey ? results.filter((c) => c.lat != null && c.lng != null && groupKey(c) === mapKey) : [];

  return (
    <>
      <PageTitle title="Browse Crops" subtitle="Find farmer supply on the map, inspect crop evidence, and combine listings into one shipment." />

      {/* Search, filters and delivery destination */}
      <section className="panel space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-52 flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search crop, e.g. Banana" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search crop" />
          </div>
          <select className={cn(selectCls, "w-auto")} value={district} onChange={(e) => setDistrict(e.target.value)} aria-label="District">
            <option value="">All districts</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select className={cn(selectCls, "w-auto")} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="qty_desc">Quantity: most first</option>
            <option value="distance" disabled={!deliveryPoint}>Distance{deliveryPoint ? "" : " (set delivery)"}</option>
          </select>
          <Button variant="outline" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
            <SlidersHorizontal className="mr-1 h-4 w-4" />Filters{activeFilters ? ` (${activeFilters})` : ""}
          </Button>
        </div>

        {showFilters && (
          <div className="grid gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1"><Label className="text-xs">Minimum quantity (kg)</Label><Input type="number" min={0} value={minQty} onChange={(e) => setMinQty(e.target.value)} /></div>
            <div className="space-y-1">
              <Label className="text-xs">Grade / quality</Label>
              <select className={selectCls} value={grade} onChange={(e) => setGrade(e.target.value)}>
                <option value="">Any grade</option>
                {grades.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label className="text-xs">Min price (₹/kg)</Label><Input type="number" min={0} value={priceMin} onChange={(e) => setPriceMin(e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Max price (₹/kg)</Label><Input type="number" min={0} value={priceMax} onChange={(e) => setPriceMax(e.target.value)} /></div>
            <div className="flex items-end justify-between gap-2">
              <label className="flex items-center gap-2 pb-2 text-sm"><Switch checked={videoOnly} onCheckedChange={setVideoOnly} />Has crop video</label>
              <Button variant="ghost" size="sm" onClick={clearFilters}>Clear</Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-2 border-t pt-3">
          <div className="min-w-44 flex-1 space-y-1">
            <Label className="text-xs">Deliver to</Label>
            <Input value={delivery} onChange={(e) => setDelivery(e.target.value)} placeholder="Town, market or address" />
          </div>
          <div className="w-44 space-y-1">
            <Label className="text-xs">Delivery district</Label>
            <select className={selectCls} value={deliveryDistrict} onChange={(e) => setDeliveryDistrict(e.target.value)}>
              <option value="">—</option>
              {KARNATAKA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <Button variant="outline" onClick={setDeliveryFromText} disabled={locBusy}>
            {locBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <MapPin className="mr-1 h-4 w-4" />}Set destination
          </Button>
          <Button variant="ghost" onClick={useBrowserLocation} disabled={locBusy} title="Uses your browser location only if you allow it">
            <Crosshair className="mr-1 h-4 w-4" />Use my location
          </Button>
          {deliveryPoint && (
            <span className="flex items-center gap-1 rounded-full bg-tint-blue px-2.5 py-1 text-xs font-semibold text-tint-blue-fg">
              Destination: {deliveryPoint.label}
              <button type="button" aria-label="Clear destination" onClick={() => { setDeliveryPoint(null); if (sort === "distance") setSort("newest"); }}><X className="h-3 w-3" /></button>
            </span>
          )}
        </div>
      </section>

      {/* Mobile Map / List toggle */}
      <div className="flex rounded-lg border bg-card p-1 lg:hidden" role="tablist">
        {(["list", "map"] as const).map((v) => (
          <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
            className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-sm font-semibold", view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
            {v === "list" ? <List className="h-4 w-4" /> : <MapIcon className="h-4 w-4" />}{v === "list" ? `List (${results.length})` : "Map"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Listings */}
        <section className={cn("panel flex min-h-0 flex-col lg:h-[calc(100vh-7rem)] lg:min-h-[36rem]", view === "map" && "hidden lg:flex")}>
          <div className="flex items-center justify-between border-b px-4 py-2.5 text-xs text-muted-foreground">
            <span><b className="text-foreground">{results.length}</b> listing{results.length === 1 ? "" : "s"}{unmapped ? ` · ${unmapped} without map location` : ""}</span>
            {(q || activeFilters > 0) && <button className="underline" onClick={clearFilters}>Reset filters</button>}
          </div>
          {results.length === 0 ? (
            <div className="m-4 rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
              {listedAll.length === 0 ? "No farmer has listed crops yet." : "No listings match these filters."}
            </div>
          ) : (
            <ul ref={listRef} className="flex-1 divide-y overflow-y-auto">
              {results.map((c) => {
                const f = profiles[c.farmer_id];
                const on = sel[c.id] !== undefined;
                const dist = distanceOf(c);
                const active = c.id === selectedId;
                return (
                  <li key={c.id} data-id={c.id} className={cn("flex gap-3 px-4 py-3 text-sm transition-colors", active ? "bg-accent" : "hover:bg-muted/60")}>
                    <Checkbox className="mt-1" checked={on} onCheckedChange={() => toggle(c.id, Number(c.quantity_kg))} aria-label={`Add ${c.name} to combined shipment`} />
                    <button type="button" onClick={() => selectListing(c)} className="flex min-w-0 flex-1 gap-3 text-left">
                      <ListingThumb url={thumbFor(c)} name={c.name} />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2">
                          <span className="font-semibold">{c.name}</span>
                          <span className="text-xs text-muted-foreground">{c.quality}</span>
                        </div>
                        <div className="truncate text-xs text-muted-foreground">{f?.display_name || "Farmer"} · {[c.location, c.district].filter(Boolean).join(", ")}</div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <b>{inr(Number(c.price_per_kg))}/kg</b>
                          <span className="text-muted-foreground">{kg(Number(c.quantity_kg))}</span>
                          {dist != null && <span className="text-xs text-muted-foreground">≈{Math.round(dist)} km straight-line</span>}
                          <VideoBadge video={evidence[c.id]?.video} />
                        </div>
                      </div>
                    </button>
                    <div className="flex flex-col items-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => setDetailId(c.id)}>View</Button>
                      {on && (
                        <Input type="number" className="h-8 w-24" min={1} max={Number(c.quantity_kg)} value={sel[c.id]}
                          onChange={(e) => setSel((s) => ({ ...s, [c.id]: Number(e.target.value) }))} aria-label="Quantity to request" />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Supply aggregation (existing order workflow) */}
          <div className="space-y-2 border-t bg-muted/40 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-muted-foreground"><Layers className="h-4 w-4" />{chosen.length} listing{chosen.length === 1 ? "" : "s"} · {new Set(chosen.map((c) => c.farmer_id)).size} farmer(s)</span>
              <span><b>{kg(total)}</b> · <b>{inr(value)}</b></span>
            </div>
            {myDemands.length > 0 && chosen.length > 0 && (
              <select className={selectCls} value={demandId} onChange={(e) => setDemandId(e.target.value)} aria-label="Link to demand">
                <option value="">Not linked to a demand</option>
                {myDemands.map((d) => <option key={d.id} value={d.id}>{d.crop_name} · {kg(Number(d.quantity_kg))}</option>)}
              </select>
            )}
            <Button className="w-full" disabled={!chosen.length || !delivery.trim() || busy} onClick={() => propose(chosen.map((c) => ({ crop: c, qty: sel[c.id] || 0 })))}>
              Send combined request to farmers
            </Button>
          </div>
        </section>

        {/* Map */}
        <section className={cn("h-[70vh] lg:sticky lg:top-4 lg:h-[calc(100vh-7rem)] lg:min-h-[36rem]", view === "list" && "hidden lg:block")}>
          <SupplyMap
            groups={groups}
            selectedKey={mapKey}
            delivery={deliveryPoint}
            onSelect={selectMarker}
            overlay={
              mapGroupListings.length > 0 && (
                <div className="absolute inset-x-2 bottom-2 max-h-[55%] overflow-y-auto rounded-lg border bg-card shadow-lg sm:inset-x-auto sm:left-2 sm:w-96">
                  <div className="flex items-center justify-between border-b px-3 py-2 text-xs text-muted-foreground">
                    <span>{mapGroupListings.length > 1 ? `${mapGroupListings.length} listings at this location` : precisionLabel[mapGroupListings[0]?.location_precision ?? "area"]}</span>
                    <button type="button" aria-label="Close" onClick={() => setMapKey(null)}><X className="h-4 w-4" /></button>
                  </div>
                  <ul className="divide-y">
                    {mapGroupListings.map((c) => (
                      <li key={c.id} className={cn("flex gap-3 p-3 text-sm", c.id === selectedId && "bg-accent")}>
                        <ListingThumb url={thumbFor(c)} name={c.name} className="h-16 w-16" />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="font-semibold">{c.name} <span className="text-xs font-normal text-muted-foreground">{c.quality}</span></div>
                          <div className="text-xs text-muted-foreground">{profiles[c.farmer_id]?.display_name || "Farmer"} · {[c.location, c.district].filter(Boolean).join(", ")}</div>
                          <div><b>{inr(Number(c.price_per_kg))}/kg</b> · {kg(Number(c.quantity_kg))}</div>
                          {c.harvest_date && <div className="text-xs text-muted-foreground">Harvested {new Date(c.harvest_date).toLocaleDateString("en-IN")}</div>}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <VideoBadge video={evidence[c.id]?.video} />
                            <Button size="sm" onClick={() => setDetailId(c.id)}>View listing</Button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            }
          />
        </section>
      </div>

      <ListingDetail
        crop={detail}
        farmerName={detail ? profiles[detail.farmer_id]?.display_name || "Farmer" : ""}
        photo={detail ? evidence[detail.id]?.photo : undefined}
        video={detail ? evidence[detail.id]?.video : undefined}
        others={detail ? listedAll.filter((c) => c.farmer_id === detail.farmer_id && c.id !== detail.id) : []}
        delivery={deliveryPoint}
        selected={!!detail && sel[detail.id] !== undefined}
        busy={busy}
        onToggle={() => detail && toggle(detail.id, Number(detail.quantity_kg))}
        onRequestOffer={(qty, offerPrice) => detail && propose([{ crop: detail, qty, pricePerKg: offerPrice }])}
        onOpenOther={(id) => setDetailId(id)}
        onOpenChange={(o) => !o && setDetailId(null)}
      />
    </>
  );
}

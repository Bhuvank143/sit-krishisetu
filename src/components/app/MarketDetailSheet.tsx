import marketBannerImg from "@/assets/market-banner.jpg";
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  ExternalLink,
  History,
  Loader2,
  MapPin,
  Phone,
  Route as RouteIcon,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { inr, inrExact, kg, type Demand, type Market, type MarketPrice } from "@/lib/data";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import type { PlaceInfo, RouteInfo } from "@/lib/maps.functions";
import { groupMarketPricesForDisplay } from "@/lib/price-service";
import {
  formatReportingTypeLabel,
  formatUnitSuffix,
  OFFICIAL_OGD_ATTRIBUTION,
  OFFICIAL_OGD_SOURCE_URL,
} from "@/lib/pricing";
import type { MatchedVehicle } from "@/lib/transport-match";
import { cn } from "@/lib/utils";

type Props = {
  market: Market | null;
  prices: MarketPrice[];
  activeCrop?: string;
  quantityKg?: number;
  demands: Demand[];
  matchedVehicles?: MatchedVehicle[];
  route: RouteInfo | null;
  routeLoading: boolean;
  straightDistanceKm: number | null;
  placeInfo: PlaceInfo | null | undefined;
  placeLoading: boolean;
  placeError: string | null;
  onLoadPlaceInfo: () => void;
  onSelectCrop?: (cropName: string) => void;
  onSelectForTransport: (market: Market) => void;
  onOpenChange: (open: boolean) => void;
};

const MARKET_TYPE_BADGE: Record<string, string> = {
  apmc: "APMC Main Yard",
  sub_market_yard: "Sub-Market Yard",
  private: "Private Buyer",
  wholesale: "Wholesale Market",
  market_yard: "Market Yard",
};

function formatDate(iso: string): string {
  const dt = new Date(`${iso}T00:00:00`);
  return Number.isNaN(dt.getTime())
    ? iso
    : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function MarketDetailSheet({
  market,
  prices,
  activeCrop,
  quantityKg = 1000,
  demands,
  matchedVehicles = [],
  route,
  routeLoading,
  straightDistanceKm,
  placeInfo,
  placeLoading,
  placeError,
  onLoadPlaceInfo,
  onSelectCrop,
  onSelectForTransport,
  onOpenChange,
}: Props) {
  if (!market) return null;

  const demoMode = isLocalDemoEnabled();
  const groupedPrices = groupMarketPricesForDisplay(prices, activeCrop ?? "", {
    includeIndicativeFallback: demoMode,
    marketDistrict: market.district,
  });
  const otherCropsHere =
    groupedPrices.length === 0 && activeCrop
      ? groupMarketPricesForDisplay(prices, "", {
          includeIndicativeFallback: demoMode,
          marketDistrict: market.district,
        })
      : [];
  const hasOfficialRecords = groupedPrices.some((g) => !g.latest.is_demo);

  const districtDemands = demands.filter(
    (d) =>
      d.status === "open" &&
      (d.delivery_location.toLowerCase().includes(market.district.toLowerCase()) ||
        (market.taluk && d.delivery_location.toLowerCase().includes(market.taluk.toLowerCase()))),
  );

  const rating = placeInfo?.rating ?? market.rating;
  const reviewCount = placeInfo?.reviewCount ?? market.rating_count ?? 0;

  // Verified Google Places or official market cover photo; otherwise clearly labelled fallback banner
  const googlePhotos = placeInfo?.photos ?? [];
  const verifiedCoverUrl = googlePhotos[0]?.url ?? market.photo_url ?? null;
  const galleryPhotos = googlePhotos.slice(1, 5);
  const coverAttribution = googlePhotos[0]?.attribution
    ? `Google Maps · © ${googlePhotos[0].attribution}`
    : market.photo_url
      ? "Verified official market photo"
      : "Illustrative KrishiSetu market banner (live yard photos require Google Places API)";

  const commoditiesText = market.demand_note?.split("·")[0]?.trim() ?? "";
  const tradeDaysText = market.demand_note?.includes("Trade days:")
    ? market.demand_note.slice(market.demand_note.indexOf("Trade days:")).trim()
    : null;
  const commoditiesList = commoditiesText
    ? commoditiesText.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  return (
    <Sheet open={!!market} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-4 sm:max-w-lg sm:p-6">
        <div className="space-y-5 pb-6">
          {/* Large Market Cover Photo */}
          <div className="relative overflow-hidden rounded-xl border bg-muted">
            <img
              src={verifiedCoverUrl ?? marketBannerImg}
              alt={verifiedCoverUrl ? market.name : `${market.name} illustrative banner`}
              loading="eager"
              className="h-44 w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3 py-2 text-[11px] text-white/90">
              {coverAttribution}
            </div>
          </div>

          {/* Small Verified Photo Gallery (Google Places when available) */}
          {galleryPhotos.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {galleryPhotos.map((p) => (
                <figure key={p.url} className="w-28 shrink-0">
                  <img
                    src={p.url}
                    alt={`${market.name} yard`}
                    loading="lazy"
                    className="h-16 w-28 rounded-md border object-cover"
                  />
                  <figcaption className="mt-0.5 truncate text-[10px] text-muted-foreground">
                    © {p.attribution}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}

          <SheetHeader className="text-left">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-tint-green text-tint-green-fg">
                <Store className="h-4 w-4" />
              </span>
              <SheetTitle className="text-xl leading-snug">{market.name}</SheetTitle>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground">
                {MARKET_TYPE_BADGE[market.market_type] ?? market.market_type}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {placeInfo?.address || market.address || `${market.taluk ? `${market.taluk}, ` : ""}${market.district}`}
              </span>
            </div>
          </SheetHeader>

          {/* Market Info, Available Commodities & Google Places */}
          <section className="space-y-2.5 rounded-lg border bg-muted/40 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                {rating != null ? (
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    {rating} ({reviewCount} {placeInfo ? "Google reviews" : market.rating_source || "reviews"})
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    Verified yard ({market.lat.toFixed(4)}°N, {market.lng.toFixed(4)}°E)
                  </span>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={onLoadPlaceInfo}
                disabled={placeLoading}
              >
                {placeLoading && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {placeInfo ? "Refresh photos & info" : "Load Google photos"}
              </Button>
            </div>

            {commoditiesList.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Available commodities
                </div>
                <div className="flex flex-wrap gap-1">
                  {commoditiesList.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border bg-card px-2 py-0.5 text-[11px] text-foreground"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {tradeDaysText && (
              <p className="text-xs text-muted-foreground">{tradeDaysText}</p>
            )}

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {(placeInfo?.phone || market.phone) && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  {placeInfo?.phone || market.phone}
                </span>
              )}
              {(placeInfo?.website || market.website) && (
                <a
                  href={placeInfo?.website || market.website || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  Official Portal
                </a>
              )}
            </div>

            {placeInfo?.hours && placeInfo.hours.length > 0 && (
              <div className="border-t pt-2 text-xs text-muted-foreground">
                {placeInfo.hours.slice(0, 3).map((h) => (
                  <div key={h}>{h}</div>
                ))}
              </div>
            )}

            {placeError && (
              <p className="text-xs text-muted-foreground">{placeError}</p>
            )}
          </section>

          {/* Route Distance */}
          <section className="rounded-lg border p-3 text-sm">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              <RouteIcon className="h-3.5 w-3.5" />
              Road Distance & Travel Time
            </div>
            {routeLoading ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Calculating route…
              </p>
            ) : route ? (
              <p>
                <b>{route.distanceKm} km</b> · approx. <b>{route.durationMin} min</b>{" "}
                <span className="text-xs text-muted-foreground">
                  {route.polyline ? "(Google Maps driving route)" : "(Estimated road distance)"}
                </span>
              </p>
            ) : straightDistanceKm != null ? (
              <p className="text-xs text-muted-foreground">
                Straight-line ≈ {Math.round(straightDistanceKm)} km (estimated road ≈{" "}
                {Math.round(straightDistanceKm * 1.3)} km).
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Set your farm location to estimate distance and transport cost.
              </p>
            )}
          </section>

          {/* Selected Crop Price (Strictly Filtered by activeCrop when selected) */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {activeCrop
                  ? `${activeCrop} Market Price (₹${formatUnitSuffix(groupedPrices[0]?.latest.unit)})`
                  : "Daily Market Prices"}
              </h3>
              {hasOfficialRecords && (
                <a
                  href={OFFICIAL_OGD_SOURCE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                >
                  data.gov.in OGD <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>

            {groupedPrices.length === 0 ? (
              <div className="space-y-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                <p>
                  {activeCrop
                    ? `No price recorded for ${activeCrop} at this market.`
                    : "No price recorded for this market."}
                </p>
                {otherCropsHere.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>Other crops recorded here:</span>
                    {otherCropsHere.map((g) => (
                      <button
                        key={g.latest.id}
                        type="button"
                        onClick={() => onSelectCrop?.(g.latest.crop_name)}
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[11px] font-semibold transition-colors",
                          g.latest.is_demo
                            ? "border border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200"
                            : "bg-tint-green text-tint-green-fg hover:bg-primary hover:text-primary-foreground",
                        )}
                      >
                        {g.latest.crop_name}{" "}
                        {inrExact(Number(g.latest.modal_price_per_kg ?? g.latest.price_per_kg))}
                        {formatUnitSuffix(g.latest.unit)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <ul className="divide-y rounded-lg border">
                {groupedPrices.map(({ latest: p, history, conflicts, isStale }) => {
                  const modalVal = Number(p.modal_price_per_kg ?? p.price_per_kg);
                  const minVal = p.min_price_per_kg != null ? Number(p.min_price_per_kg) : null;
                  const maxVal = p.max_price_per_kg != null ? Number(p.max_price_per_kg) : null;
                  const unitSuffix = formatUnitSuffix(p.unit);
                  const srcLower = p.source.toLowerCase();
                  const badgeText = p.is_demo
                    ? "INDICATIVE ESTIMATE"
                    : srcLower.includes("ceda")
                      ? "CEDA AGMARKNET"
                      : srcLower.includes("krama")
                        ? "KRAMA · OFFICIAL EXPORT"
                        : srcLower.includes("rems")
                          ? "ReMS · AUTHORIZED FEED"
                          : "OFFICIAL AGMARKNET";

                  return (
                    <li key={p.id} className="space-y-2 px-3 py-2.5 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="font-semibold">
                            {p.crop_name}
                            {p.variety ? (
                              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                ({p.variety})
                              </span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <CalendarDays className="h-3 w-3" />
                            {p.is_demo || !p.price_date ? (
                              <span className="font-medium text-amber-800">
                                Indicative presentation estimate · No official reporting date ({p.source})
                              </span>
                            ) : (
                              <>
                                <span>
                                  {isStale ? "Last reported" : "Reported"}: {formatDate(p.price_date)}
                                </span>
                                {p.source_url ? (
                                  <a
                                    href={p.source_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-0.5 text-primary hover:underline"
                                  >
                                    · {p.source}
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                ) : (
                                  <span>· {p.source}</span>
                                )}
                                <span>· {formatReportingTypeLabel(p.reporting_type)}</span>
                                {isStale ? (
                                  <span className="font-semibold text-amber-700">· Historical (&gt;7d)</span>
                                ) : p.price_date === new Date().toISOString().slice(0, 10) ? (
                                  <span className="font-semibold text-tint-green-fg">· Today</span>
                                ) : (
                                  <span className="font-semibold text-tint-green-fg">· Prior date</span>
                                )}
                              </>
                            )}
                          </div>
                          {(p.original_modal_price != null || p.arrivals_qty != null) && (
                            <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground">
                              {p.original_modal_price != null && (
                                <span>
                                  Original: ₹{p.original_modal_price.toLocaleString("en-IN")}{" "}
                                  {p.original_unit}
                                </span>
                              )}
                              {p.arrivals_qty != null && (
                                <span>
                                  Arrivals: {p.arrivals_qty.toLocaleString("en-IN")}{" "}
                                  {p.arrivals_unit ?? ""}
                                </span>
                              )}
                            </div>
                          )}
                          {p.last_updated_at && (
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Clock className="h-2.5 w-2.5" />
                              Recorded: {new Date(p.last_updated_at).toLocaleString("en-IN")}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-primary">
                            Modal {inrExact(modalVal)}
                            {unitSuffix}
                          </div>
                          {minVal != null && maxVal != null && (
                            <div className="text-[11px] text-muted-foreground">
                              Min {inrExact(minVal)} · Max {inrExact(maxVal)}
                            </div>
                          )}
                          <span
                            className={cn(
                              "mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold",
                              p.is_demo
                                ? "border border-amber-300 bg-amber-100 text-amber-900"
                                : "bg-tint-green text-tint-green-fg",
                            )}
                          >
                            {badgeText}
                          </span>
                        </div>
                      </div>

                      {conflicts.length > 0 && (
                        <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50/80 px-2.5 py-2 text-[11px] text-amber-950">
                          <div className="flex items-center gap-1 font-semibold">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                            Cross-source conflict preserved (not merged):
                          </div>
                          {conflicts.slice(0, 2).map((c) => (
                            <div key={`${c.priceDate}-${c.variety}`} className="space-y-0.5 pl-4">
                              <div className="font-medium">
                                {formatDate(c.priceDate)} ({c.variety}):
                              </div>
                              {c.entries.map((e) => (
                                <div key={`${e.source}-${e.datasetId ?? ""}`}>
                                  {e.source}:{" "}
                                  <b>
                                    {inr(e.modalPricePerKg)}
                                    {formatUnitSuffix(e.unit)}
                                  </b>{" "}
                                  ({e.unit})
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}

                      {history.length > 1 && (
                        <div className="space-y-1 rounded bg-muted/40 px-2.5 py-2 text-[11px] text-muted-foreground">
                          <div className="flex items-center gap-1 font-semibold text-foreground/80">
                            <History className="h-3 w-3" />
                            Reporting history ({history.length} record{history.length === 1 ? "" : "s"}):
                          </div>
                          <div className="divide-y divide-border/50">
                            {history.slice(0, 8).map((h) => {
                              const hUnit = formatUnitSuffix(h.unit);
                              return (
                                <div
                                  key={h.id}
                                  className="flex flex-wrap items-center justify-between gap-2 py-1"
                                >
                                  <span>
                                    <b>{formatDate(h.price_date)}</b> · {h.variety || "Standard"} ·{" "}
                                    <span className="text-[10px]">
                                      {h.source}
                                      {h.arrivals_qty != null
                                        ? ` · Arr ${h.arrivals_qty.toLocaleString("en-IN")} ${h.arrivals_unit ?? ""}`
                                        : ""}
                                    </span>
                                  </span>
                                  <span className="text-right font-medium text-foreground">
                                    Modal {inrExact(Number(h.modal_price_per_kg ?? h.price_per_kg))}
                                    {hUnit}
                                    {h.min_price_per_kg != null && h.max_price_per_kg != null
                                      ? ` (${inrExact(Number(h.min_price_per_kg))}–${inrExact(Number(h.max_price_per_kg))})`
                                      : ""}
                                    {h.original_modal_price != null && (
                                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                                        [Orig {h.original_modal_price.toLocaleString("en-IN")} {h.original_unit}]
                                      </span>
                                    )}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {hasOfficialRecords && (
              <p className="text-[11px] text-muted-foreground">
                Attribution: {OFFICIAL_OGD_ATTRIBUTION}. Quintal prices converted to ₹/kg (÷ 100); Coconut per 1,000 / per piece converted to ₹/piece with original units preserved.
              </p>
            )}
          </section>

          {/* Inline Transport Matching Preview */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Matching Transport ({kg(quantityKg > 0 ? quantityKg : 500)})
            </h3>
            {matchedVehicles.length === 0 ? (
              <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                No available vehicles found right now.
              </p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {matchedVehicles.slice(0, 2).map((m) => (
                  <li key={m.vehicle.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div>
                      <div className="font-semibold text-foreground">
                        {m.vehicle.vehicle_type} · {kg(Number(m.vehicle.capacity_kg))}
                      </div>
                      <div className="text-muted-foreground">
                        {m.transporter?.business_name || m.transporter?.display_name || "Transporter"}
                        {m.pickupDistanceKm != null ? ` · ${m.pickupDistanceKm} km away` : ""}
                        {` · ${m.fitsSingleTrip ? `${m.utilizationPct}% load` : `${m.trips} trips`}`}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-primary">{inr(m.estimatedFare)}</div>
                      <div className="text-[10px] text-muted-foreground">Est. fare</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Open Buyer Demand in District */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Open Buyer Demand in {market.district}
            </h3>
            {districtDemands.length === 0 ? (
              <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                No open buyer demand recorded in {market.district} right now.
              </p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {districtDemands.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div>
                      <div className="font-semibold text-foreground">{d.crop_name}</div>
                      <div className="text-muted-foreground">{d.delivery_location}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-foreground">{inr(Number(d.target_price_per_kg))}/kg</div>
                      <div className="text-muted-foreground">{kg(Number(d.quantity_kg))}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="border-t pt-4">
            <Button
              className="w-full"
              onClick={() => {
                onSelectForTransport(market);
                onOpenChange(false);
              }}
            >
              <Truck className="mr-2 h-4 w-4" />
              Find & Book Transporters for This Market
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

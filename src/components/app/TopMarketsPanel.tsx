import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronUp, Loader2, Plus, Sparkles, Store, Truck } from "lucide-react";
import { Panel } from "@/components/app/bits";
import { AddCropDialog } from "@/components/app/forms";
import { VoiceRecommendationAssistant } from "@/components/app/VoiceRecommendationAssistant";
import { Button } from "@/components/ui/button";
import { explainTopMarkets } from "@/lib/advisor.functions";
import {
  inr,
  inrExact,
  kg,
  type Crop,
  type Demand,
  type Market,
  type MarketPrice,
  type Vehicle,
} from "@/lib/data";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { demoExplainTopMarkets } from "@/lib/demo/fallbacks";
import { approxCoordsForPlace, type LatLng } from "@/lib/geo";
import { formatReportingTypeLabel, formatUnitSuffix } from "@/lib/pricing";
import { rankMarketsForCrop, type RankedMarketRecommendation } from "@/lib/recommend";
import type { PublishedCropSummary } from "@/lib/voice-announcement";
import { cn } from "@/lib/utils";

type Props = {
  userId: string;
  farmLocation: string;
  myCrops: Crop[];
  markets: Market[];
  prices: MarketPrice[];
  demands: Demand[];
  vehicles: Vehicle[];
  activeCropName: string;
  activeQuantityKg: number;
  origin: LatLng | null;
  originLabel: string;
  roadDistancesKm: Record<string, number>;
  selectedMarketId: string | null;
  autoAnnounceEvent?: PublishedCropSummary | null | undefined;
  recommendationsLoading?: boolean | undefined;
  onActiveCropChange: (cropName: string, quantityKg: number, cropId: string | null) => void;
  onInspectMarket: (market: Market) => void;
  onSelectForTransport: (rec: RankedMarketRecommendation) => void;
};

export function TopMarketsPanel({
  userId,
  farmLocation,
  myCrops,
  markets,
  prices,
  demands,
  vehicles,
  activeCropName,
  activeQuantityKg,
  origin,
  originLabel,
  roadDistancesKm,
  selectedMarketId,
  autoAnnounceEvent = null,
  recommendationsLoading = false,
  onActiveCropChange,
  onInspectMarket,
  onSelectForTransport,
}: Props) {
  const listedCrops = useMemo(
    () => myCrops.filter((c) => c.status === "listed"),
    [myCrops],
  );
  const [selectedCropId, setSelectedCropId] = useState<string>(listedCrops[0]?.id ?? "");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [localPublishedEvent, setLocalPublishedEvent] = useState<PublishedCropSummary | null>(null);
  const [speakingMarketIndex, setSpeakingMarketIndex] = useState<number | null>(null);
  const [settledSig, setSettledSig] = useState<string>("");
  const panelRef = useRef<HTMLDivElement>(null);

  const activeVoiceEvent = useMemo(() => {
    if (localPublishedEvent && autoAnnounceEvent) {
      return localPublishedEvent.publishNonce >= autoAnnounceEvent.publishNonce
        ? localPublishedEvent
        : autoAnnounceEvent;
    }
    return localPublishedEvent ?? autoAnnounceEvent ?? null;
  }, [localPublishedEvent, autoAnnounceEvent]);

  const resolvedOrigin = useMemo<LatLng>(() => {
    if (origin) return origin;
    const fromText = approxCoordsForPlace(originLabel || farmLocation);
    return fromText ? { lat: fromText.lat, lng: fromText.lng } : { lat: 12.5218, lng: 76.8951 };
  }, [origin, originLabel, farmLocation]);

  const effectiveCropName = activeCropName.trim() || listedCrops[0]?.name || "";
  const effectiveQty = activeQuantityKg > 0 ? activeQuantityKg : Number(listedCrops[0]?.quantity_kg ?? 1000);

  const demo = isLocalDemoEnabled();
  const recommendations = useMemo(
    () =>
      rankMarketsForCrop({
        markets,
        prices,
        demands,
        vehicles,
        cropName: effectiveCropName,
        quantityKg: effectiveQty,
        origin: resolvedOrigin,
        roadDistancesKm,
        limit: 3,
        includeIndicativeFallback: demo,
      }),
    [markets, prices, demands, vehicles, effectiveCropName, effectiveQty, resolvedOrigin, roadDistancesKm, demo],
  );

  const explainFn = useServerFn(explainTopMarkets);
  const sig = `${effectiveCropName.toLowerCase()}|${effectiveQty}|${recommendations.map((r) => `${r.id}:${r.net}:${r.distanceKm}`).join("|")}`;

  const explainMutation = useMutation({
    mutationFn: async (input: { recs: RankedMarketRecommendation[]; runSig: string }) => {
      const payload = {
        crop: effectiveCropName,
        quantityKg: effectiveQty,
        originLabel: originLabel || farmLocation || "Your farm",
        markets: input.recs.map((r) => ({
          marketId: r.id,
          name: r.name,
          district: r.market.district,
          marketType: r.market.market_type,
          pricePerKg: r.pricePerKg,
          distanceKm: r.distanceKm,
          gross: r.gross,
          transport: r.transport,
          handling: r.handling,
          fees: r.fees,
          net: r.net,
          demandCount: r.demandCount,
          rating: r.rating,
        })),
      };
      if (demo) {
        return { result: demoExplainTopMarkets(payload), runSig: input.runSig };
      }
      try {
        return { result: await explainFn({ data: payload }), runSig: input.runSig };
      } catch {
        return { result: demoExplainTopMarkets(payload), runSig: input.runSig };
      }
    },
    onSuccess: (res) => {
      setSettledSig(res.runSig);
    },
  });

  useEffect(() => {
    if (!effectiveCropName || recommendationsLoading) return;
    if (recommendations.length === 0) {
      setSettledSig(sig);
      return;
    }
    explainMutation.mutate({ recs: recommendations, runSig: sig });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, effectiveCropName, recommendationsLoading]);

  const explanationMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of explainMutation.data?.result?.explanations ?? []) {
      map[item.marketId] = item.reason;
    }
    return map;
  }, [explainMutation.data]);

  const voiceTriggerKey = activeVoiceEvent
    ? `${activeVoiceEvent.id}:${activeVoiceEvent.publishNonce}`
    : null;
  const recommendationsSettled =
    !recommendationsLoading &&
    (recommendations.length === 0 || (settledSig === sig && !explainMutation.isPending));
  const voiceReady = Boolean(activeVoiceEvent) && recommendationsSettled;

  useEffect(() => {
    if (autoAnnounceEvent?.id) {
      setSelectedCropId(autoAnnounceEvent.id);
    }
  }, [autoAnnounceEvent?.id]);

  useEffect(() => {
    if (activeVoiceEvent && panelRef.current) {
      panelRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeVoiceEvent]);

  function handleCropPublished(published: PublishedCropSummary) {
    setLocalPublishedEvent(published);
    setSelectedCropId(published.id);
    onActiveCropChange(published.name, published.quantity_kg, published.id);
  }

  function handleSelectListedCrop(id: string) {
    setSelectedCropId(id);
    const found = listedCrops.find((c) => c.id === id);
    if (found) {
      onActiveCropChange(found.name, Number(found.quantity_kg), found.id);
    }
  }

  return (
    <Panel
      title="Top 3 Market Recommendations"
      action={
        <div className="flex flex-wrap items-center gap-2">
          {listedCrops.length > 0 && (
            <select
              className="h-8 rounded-md border border-input bg-card px-2 text-xs"
              value={selectedCropId}
              onChange={(e) => handleSelectListedCrop(e.target.value)}
              aria-label="Select your listed crop"
            >
              <option value="">Selected: {effectiveCropName || "Choose crop"}</option>
              {listedCrops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {kg(Number(c.quantity_kg))}
                </option>
              ))}
            </select>
          )}
          <AddCropDialog
            userId={userId}
            location={farmLocation}
            onPublished={handleCropPublished}
            trigger={
              <Button size="sm" variant="outline">
                <Plus className="mr-1 h-3.5 w-3.5" />
                List crop
              </Button>
            }
          />
        </div>
      }
    >
      <div ref={panelRef} className="space-y-4">
        {activeVoiceEvent && (
          <VoiceRecommendationAssistant
            cropName={activeVoiceEvent.name}
            quantityKg={activeVoiceEvent.quantity_kg}
            listedPricePerKg={activeVoiceEvent.price_per_kg}
            unit={activeVoiceEvent.unit}
            district={activeVoiceEvent.district}
            location={activeVoiceEvent.location}
            recommendations={recommendations}
            readyToAnnounce={voiceReady}
            triggerKey={voiceTriggerKey}
            onSpeakingMarketIndexChange={setSpeakingMarketIndex}
          />
        )}

      {recommendationsLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading Top 3 Market Recommendations for your listing…
        </div>
      ) : !effectiveCropName ? (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Choose a crop above to see the best 3 markets by estimated net earnings.
        </div>
      ) : recommendations.length === 0 ? (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No official AGMARKNET prices reported for <b>{effectiveCropName}</b> yet. Top 3 profit recommendations require verified government-reported prices.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Estimated earnings for{" "}
              <b>
                {recommendations[0]?.priceUnit === "INR/piece"
                  ? `${effectiveQty.toLocaleString("en-IN")} pieces`
                  : kg(effectiveQty)}
              </b>{" "}
              of <b>{effectiveCropName}</b> from{" "}
              <b>{originLabel || farmLocation || "your farm"}</b>
            </span>
            {explainMutation.isPending && (
              <span className="inline-flex items-center gap-1 text-primary">
                <Loader2 className="h-3 w-3 animate-spin" />
                Updating summary…
              </span>
            )}
          </div>

          {recommendations.some((r) => r.priceIsDemo) && (
            <div className="rounded-lg border border-amber-300 bg-amber-50/80 px-3 py-2 text-xs text-amber-950">
              {recommendations.every((r) => r.priceIsDemo)
                ? `No official KRAMA or AGMARKNET reports found for ${effectiveCropName}. Showing clearly marked indicative presentation estimates below.`
                : `Verified KRAMA/AGMARKNET price recommendations are listed first; additional slots use clearly marked indicative estimates where official reports are unavailable.`}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            {recommendations.map((rec, index) => {
              const isBest = index === 0;
              const isSelected = rec.id === selectedMarketId;
              const isSpoken = speakingMarketIndex === index;
              const isExpanded = expandedId === rec.id;
              const reason = explanationMap[rec.id];
              const otherCharges = rec.handling + rec.fees;

              return (
                <div
                  key={rec.id}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border bg-card p-5 transition-all",
                    isBest && "border-primary bg-accent/25 ring-1 ring-primary/25",
                    !isBest && isSelected && "border-primary/60",
                    isSpoken && "ring-2 ring-primary shadow-sm",
                  )}
                >
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-xs font-bold",
                              isBest
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground",
                            )}
                          >
                            {isBest ? "#1 Best Return" : `#${index + 1}`}
                          </span>
                          {rec.demandCount > 0 && (
                            <span className="text-xs font-medium text-tint-green-fg">
                              {rec.demandCount} buyer{rec.demandCount > 1 ? "s" : ""} active
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 truncate text-base font-bold">{rec.name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {rec.market.district} · {rec.distanceKm} km{" "}
                          <span>({rec.distanceSource === "google_routes" ? "road route" : "est. road"})</span>
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span
                          className={cn(
                            "block rounded px-1.5 py-0.5 text-[10px] font-bold",
                            rec.priceIsDemo
                              ? "border border-amber-300 bg-amber-100 text-amber-900"
                              : "bg-tint-green text-tint-green-fg",
                          )}
                        >
                          {rec.priceIsDemo
                            ? "ESTIMATED · INDICATIVE"
                            : `VERIFIED · ${formatReportingTypeLabel(rec.reportingType).toUpperCase()}`}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-muted-foreground">
                          {rec.priceSource}
                        </span>
                      </div>
                    </div>

                    {/* Prominent Net Earnings */}
                    <div className="rounded-lg bg-muted/50 px-3.5 py-3">
                      <div className="text-xs text-muted-foreground">Estimated net return</div>
                      <div className="mt-0.5 font-display text-2xl font-extrabold text-primary">
                        {inr(rec.net)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {rec.priceIsDemo || !rec.priceDate
                          ? "Indicative estimate · No official date"
                          : `Reported ${new Date(`${rec.priceDate}T00:00:00`).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}`}
                        {" · "}
                        {rec.demandCount > 0
                          ? `${kg(rec.demandKg)} open buyer demand`
                          : "No open demand recorded"}
                      </div>
                    </div>

                    {/* Simple 3-line summary */}
                    <dl className="space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-muted-foreground">
                          Gross ({inrExact(rec.pricePerKg)}
                          {formatUnitSuffix(rec.priceUnit)} modal)
                        </dt>
                        <dd className="font-semibold">{inr(rec.gross)}</dd>
                      </div>
                      {rec.originalModalPrice != null && (
                        <div className="flex justify-between text-[11px] text-muted-foreground">
                          <dt>Original rate{rec.arrivalsQty != null ? " / arrivals" : ""}</dt>
                          <dd>
                            ₹{rec.originalModalPrice.toLocaleString("en-IN")} {rec.originalUnit}
                            {rec.arrivalsQty != null
                              ? ` · ${rec.arrivalsQty.toLocaleString("en-IN")} ${rec.arrivalsUnit ?? ""}`
                              : ""}
                          </dd>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <dt className="text-muted-foreground">
                          Transport ({rec.rateIsEstimated ? "est. rate" : "vehicle rate"})
                        </dt>
                        <dd className="text-muted-foreground">−{inr(rec.transport)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-muted-foreground">Other known expenses</dt>
                        <dd className="text-muted-foreground">
                          {otherCharges > 0 ? `−${inr(otherCharges)}` : "₹0"}
                        </dd>
                      </div>
                    </dl>

                    {/* Expandable AI reason + itemized breakdown */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        <Sparkles className="h-3 w-3" />
                        Why recommended & breakdown
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 space-y-2 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                          {reason && <p className="leading-relaxed text-foreground">{reason}</p>}
                          <div className="space-y-1 border-t pt-2">
                            <div className="flex justify-between">
                              <span>
                                Transport ({rec.trips} trip{rec.trips > 1 ? "s" : ""} at{" "}
                                {inr(rec.ratePerKmUsed)}/km)
                              </span>
                              <span>{inr(rec.transport)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Loading & handling (est.)</span>
                              <span>{inr(rec.handling)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>
                                Market fee ({rec.feePctUsed === 0 ? "Direct 0%" : "APMC 1%"})
                              </span>
                              <span>{inr(rec.fees)}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex gap-2 border-t pt-3">
                    <Button
                      size="sm"
                      variant={isBest ? "default" : "outline"}
                      className="flex-1"
                      onClick={() => onSelectForTransport(rec)}
                    >
                      <Truck className="mr-1.5 h-3.5 w-3.5" />
                      Select & Match
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onInspectMarket(rec.market)}
                    >
                      <Store className="mr-1 h-3.5 w-3.5" />
                      Details
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      </div>
    </Panel>
  );
}

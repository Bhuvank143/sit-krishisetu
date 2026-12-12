import { CalendarDays, MapPin, Star, Store, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inrExact, type Market, type MarketPrice } from "@/lib/data";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import type { PlaceInfo } from "@/lib/maps.functions";
import { getMarketCropPriceSummary, groupMarketPricesForDisplay } from "@/lib/price-service";
import { formatReportingTypeLabel, formatUnitSuffix } from "@/lib/pricing";
import { cn } from "@/lib/utils";

type Props = {
  market: Market;
  prices: MarketPrice[];
  activeCrop?: string;
  distanceKm: number | null;
  isRoadDistance?: boolean;
  placeInfo?: PlaceInfo | null;
  onSelectCrop?: (cropName: string) => void;
  onOpenDetails: () => void;
  onClose: () => void;
};

const MARKET_TYPE_LABEL: Record<string, string> = {
  apmc: "APMC Main Yard",
  sub_market_yard: "Sub-Market Yard",
  private: "Private Buyer",
  wholesale: "Wholesale",
  market_yard: "Market Yard",
  supermarket: "Supermarket",
  processor: "Processor",
  hotel: "Hotel Supply",
  restaurant: "Restaurant",
  private_buyer: "Private Buyer",
};

function formatDate(iso: string): string {
  const dt = new Date(`${iso}T00:00:00`);
  return Number.isNaN(dt.getTime())
    ? iso
    : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function MarketPreviewCard({
  market,
  prices,
  activeCrop,
  distanceKm,
  isRoadDistance = false,
  placeInfo,
  onSelectCrop,
  onOpenDetails,
  onClose,
}: Props) {
  const verifiedPhotoUrl = placeInfo?.photos?.[0]?.url ?? market.photo_url ?? null;
  const rating = placeInfo?.rating ?? market.rating;
  const demoMode = isLocalDemoEnabled();

  const summary = getMarketCropPriceSummary(prices, market.id, activeCrop ?? "", {
    includeIndicativeFallback: demoMode,
    marketDistrict: market.district,
  });
  const featuredPrice = summary.latest;
  const otherMarketCrops = !featuredPrice
    ? groupMarketPricesForDisplay(
        prices.filter((p) => p.market_id === market.id),
        "",
        { includeIndicativeFallback: demoMode, marketDistrict: market.district },
      ).slice(0, 4)
    : [];

  const modalVal = featuredPrice
    ? Number(featuredPrice.modal_price_per_kg ?? featuredPrice.price_per_kg)
    : null;
  const minVal =
    featuredPrice?.min_price_per_kg != null ? Number(featuredPrice.min_price_per_kg) : null;
  const maxVal =
    featuredPrice?.max_price_per_kg != null ? Number(featuredPrice.max_price_per_kg) : null;

  return (
    <div
      className="animate-in fade-in-0 slide-in-from-bottom-2 duration-200 absolute bottom-3 left-3 right-3 z-[450] rounded-xl border bg-card/95 p-3.5 text-sm shadow-xl backdrop-blur sm:right-auto sm:w-96"
      role="dialog"
      aria-label={`Preview of ${market.name}`}
    >
      <div className="flex items-start gap-3">
        {verifiedPhotoUrl ? (
          <img
            src={verifiedPhotoUrl}
            alt={market.name}
            loading="lazy"
            className="h-14 w-16 shrink-0 rounded-lg border object-cover"
          />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-tint-green text-tint-green-fg">
            <Store className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <div className="truncate font-bold leading-snug">{market.name}</div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close market preview"
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground/80">
              {MARKET_TYPE_LABEL[market.market_type] ?? market.market_type}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="h-3 w-3" />
              {market.district}
            </span>
            {distanceKm != null && (
              <span>{isRoadDistance ? `${distanceKm} km road` : `≈${Math.round(distanceKm)} km`}</span>
            )}
            {rating != null && (
              <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                {rating}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-2.5 border-t pt-2.5">
        {!featuredPrice || modalVal == null ? (
          <div className="space-y-1.5 rounded-md bg-muted/60 px-2.5 py-2 text-xs text-muted-foreground">
            <div>
              {activeCrop ? (
                <>
                  <span className="font-semibold text-foreground">{activeCrop}:</span> No price recorded at this market.
                </>
              ) : (
                "No price recorded at this market."
              )}
            </div>
            {otherMarketCrops.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[10px]">
                <span className="text-muted-foreground">Recorded here:</span>
                {otherMarketCrops.map((g) => (
                  <button
                    key={g.latest.id}
                    type="button"
                    onClick={() => onSelectCrop?.(g.latest.crop_name)}
                    className={cn(
                      "rounded px-1.5 py-0.5 font-semibold transition-colors",
                      g.latest.is_demo
                        ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                        : "bg-tint-green text-tint-green-fg hover:bg-primary hover:text-primary-foreground",
                    )}
                  >
                    {g.latest.crop_name} {inrExact(Number(g.latest.modal_price_per_kg ?? g.latest.price_per_kg))}
                    {formatUnitSuffix(g.latest.unit)}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-foreground">{featuredPrice.crop_name}</span>
                {featuredPrice.variety && (
                  <span className="text-xs text-muted-foreground">({featuredPrice.variety})</span>
                )}
              </div>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-bold",
                  featuredPrice.is_demo
                    ? "border border-amber-300 bg-amber-100 text-amber-900"
                    : "bg-tint-green text-tint-green-fg",
                )}
              >
                {featuredPrice.is_demo
                  ? "INDICATIVE ESTIMATE"
                  : formatReportingTypeLabel(featuredPrice.reporting_type).toUpperCase()}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div>
                <span className="text-muted-foreground">Modal: </span>
                <span className="text-sm font-bold text-primary">
                  {inrExact(modalVal)}
                  {formatUnitSuffix(featuredPrice.unit)}
                </span>
              </div>
              {minVal != null && maxVal != null && (
                <div className="text-muted-foreground">
                  Min–Max:{" "}
                  <b className="text-foreground">
                    {inrExact(minVal)}–{inrExact(maxVal)}
                    {formatUnitSuffix(featuredPrice.unit)}
                  </b>
                </div>
              )}
            </div>

            {(featuredPrice.original_modal_price != null || featuredPrice.arrivals_qty != null) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground">
                {featuredPrice.original_modal_price != null && (
                  <span>
                    Orig: ₹{featuredPrice.original_modal_price.toLocaleString("en-IN")}{" "}
                    {featuredPrice.original_unit}
                  </span>
                )}
                {featuredPrice.arrivals_qty != null && (
                  <span>
                    Arrivals: {featuredPrice.arrivals_qty.toLocaleString("en-IN")}{" "}
                    {featuredPrice.arrivals_unit ?? ""}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3 w-3" />
                {featuredPrice.is_demo || !featuredPrice.price_date ? (
                  <span className="font-medium text-amber-800">
                    Indicative estimate · No official report date
                  </span>
                ) : (
                  <>
                    {summary.isStale ? "Last reported" : "Reported"}: {formatDate(featuredPrice.price_date)}
                    {summary.isStale ? (
                      <span className="font-semibold text-amber-700"> · Historical (&gt;7d)</span>
                    ) : featuredPrice.price_date === new Date().toISOString().slice(0, 10) ? (
                      <span className="font-semibold text-tint-green-fg"> · Today</span>
                    ) : (
                      <span className="font-semibold text-tint-green-fg"> · Prior date</span>
                    )}
                  </>
                )}
              </span>
              <span className="truncate max-w-36">{featuredPrice.source}</span>
            </div>

            {summary.previousReports.length > 0 && (
              <div className="rounded bg-muted/60 px-2 py-1 text-[10px] text-muted-foreground">
                Prev:{" "}
                {summary.previousReports
                  .slice(0, 2)
                  .map(
                    (prev) =>
                      `${formatDate(prev.price_date)} (${inrExact(Number(prev.modal_price_per_kg ?? prev.price_per_kg))}${formatUnitSuffix(prev.unit)})`,
                  )
                  .join(" · ")}
              </div>
            )}

            {summary.conflicts.length > 0 && (
              <div className="rounded bg-amber-100/80 px-2 py-1 text-[10px] font-medium text-amber-900">
                Cross-source variance detected ({summary.conflicts[0]!.entries.length} sources) — open details to compare
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-2.5 flex justify-end">
        <Button size="sm" className="h-7 w-full text-xs" onClick={onOpenDetails}>
          View Details & Transport
        </Button>
      </div>
    </div>
  );
}

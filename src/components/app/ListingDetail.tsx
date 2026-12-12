import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ImageOff, Loader2, MapPin, Route as RouteIcon, Sprout, Video } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { evidenceStatusLabel, useSignedUrl, type Evidence } from "@/lib/evidence";
import { haversineKm, precisionLabel } from "@/lib/geo";
import { getRoute } from "@/lib/maps.functions";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { demoGetRoute } from "@/lib/demo/fallbacks";
import { inr, kg, type Crop } from "@/lib/data";

export function ListingThumb({ url, name, className = "h-14 w-14" }: { url: string | null | undefined; name: string; className?: string }) {
  return url ? (
    <img src={url} alt={`${name} photo from farmer`} loading="lazy" className={`${className} shrink-0 rounded-md border object-cover`} />
  ) : (
    <span className={`${className} flex shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground`} title="No photo uploaded">
      <Sprout className="h-5 w-5" />
    </span>
  );
}

export function VideoBadge({ video }: { video: Evidence | undefined }) {
  if (!video) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-tint-blue px-2 py-0.5 text-[11px] font-semibold text-tint-blue-fg">
      <Video className="h-3 w-3" />Crop video available
    </span>
  );
}

const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null);

type Props = {
  crop: Crop | null;
  farmerName: string;
  photo: Evidence | undefined;
  video: Evidence | undefined;
  others: Crop[];
  delivery: { lat: number; lng: number; label: string } | null;
  selected: boolean;
  busy: boolean;
  onToggle: () => void;
  onRequestOffer: (qty: number, offerPricePerKg?: number) => void;
  onOpenOther: (id: string) => void;
  onOpenChange: (open: boolean) => void;
};

export function ListingDetail(props: Props) {
  return (
    <Sheet open={!!props.crop} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {props.crop && <DetailBody key={props.crop.id} {...props} crop={props.crop} />}
      </SheetContent>
    </Sheet>
  );
}

function DetailBody({ crop, farmerName, photo, video, others, delivery, selected, busy, onToggle, onRequestOffer, onOpenOther }: Props & { crop: Crop }) {
  const photoUrl = useSignedUrl(photo?.storage_path);
  const videoUrl = useSignedUrl(video?.storage_path);
  const [qty, setQty] = useState(Number(crop.quantity_kg));
  const [offerPrice, setOfferPrice] = useState(Number(crop.price_per_kg));
  const minOfferFloor =
    crop.reference_price_per_kg != null
      ? Math.min(Number(crop.price_per_kg), Number(crop.reference_price_per_kg))
      : 0.5;
  const offerTooLow = !Number.isFinite(offerPrice) || offerPrice <= 0 || offerPrice < minOfferFloor;
  const hasCoords = crop.lat != null && crop.lng != null;
  const route = useQuery({
    queryKey: ["route", crop.id, delivery?.lat, delivery?.lng],
    enabled: hasCoords && !!delivery,
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: () =>
      isLocalDemoEnabled()
        ? demoGetRoute({ lat: crop.lat!, lng: crop.lng! }, { lat: delivery!.lat, lng: delivery!.lng })
        : getRoute({ data: { from: { lat: crop.lat!, lng: crop.lng! }, to: { lat: delivery!.lat, lng: delivery!.lng } } }),
  });

  return (
    <div className="space-y-5 pb-6">
      <SheetHeader className="text-left">
        <SheetTitle className="text-xl">{crop.name} <span className="text-sm font-normal text-muted-foreground">· {crop.quality}</span></SheetTitle>
        <p className="text-sm text-muted-foreground">Listed by <b className="text-foreground">{farmerName}</b></p>
      </SheetHeader>

      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Crop photo</h3>
        {photo ? (
          photoUrl.loading ? <div className="flex aspect-video items-center justify-center rounded-md bg-muted"><Loader2 className="h-5 w-5 animate-spin" /></div>
          : photoUrl.url ? <img src={photoUrl.url} alt={`${crop.name} uploaded by farmer`} className="aspect-video w-full rounded-md border object-cover" />
          : <p className="text-sm text-destructive">Photo couldn't be loaded.</p>
        ) : (
          <div className="flex items-center gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground"><ImageOff className="h-4 w-4" />No photo uploaded</div>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Crop video</h3>
          <span className="text-xs text-muted-foreground">{evidenceStatusLabel(video)}</span>
        </div>
        {video ? (
          videoUrl.loading ? <div className="flex aspect-video items-center justify-center rounded-md bg-muted"><Loader2 className="h-5 w-5 animate-spin" /></div>
          : videoUrl.url ? (
            <video src={videoUrl.url} controls playsInline preload="metadata" controlsList="nodownload" className="aspect-video w-full rounded-md bg-chrome" />
          ) : <p className="text-sm text-destructive">Video couldn't be loaded: {videoUrl.error}</p>
        ) : (
          <div className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">The farmer hasn't uploaded a video for this listing.</div>
        )}
        {video && <p className="text-xs text-muted-foreground">Recorded/uploaded by the farmer. A video helps you inspect the crop but doesn't prove grade, quantity, ownership or freshness.</p>}
      </section>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Price</dt>
          <dd className="text-lg font-bold">{inr(Number(crop.price_per_kg))}/kg</dd>
          {crop.reference_price_per_kg != null && (
            <dd className="text-[11px] text-muted-foreground">
              Ref modal: {inr(Number(crop.reference_price_per_kg))}/kg (cap {inr(Number(crop.reference_max_price_per_kg ?? Number(crop.reference_price_per_kg) + 2))}/kg)
              {crop.reference_market_name ? ` · ${crop.reference_market_name}` : ""}
              {crop.reference_date ? ` · ${fmtDate(crop.reference_date)}` : ""}
            </dd>
          )}
        </div>
        <div><dt className="text-xs text-muted-foreground">Available quantity</dt><dd className="text-lg font-bold">{kg(Number(crop.quantity_kg))}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Grade</dt><dd>{crop.quality}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Available from</dt><dd className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{fmtDate(crop.available_from)}</dd></div>
        {crop.harvest_date && <div><dt className="text-xs text-muted-foreground">Harvest date</dt><dd>{fmtDate(crop.harvest_date)}</dd></div>}
        <div className="col-span-2">
          <dt className="text-xs text-muted-foreground">Location</dt>
          <dd className="flex items-start gap-1"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{[crop.location, crop.district].filter(Boolean).join(", ") || "Not given"}</dd>
          <dd className="text-xs text-muted-foreground">{hasCoords ? precisionLabel[crop.location_precision ?? "area"] : "Not placed on the map"}</dd>
        </div>
      </dl>

      <section className="rounded-md bg-muted/60 p-3 text-sm">
        <div className="mb-1 flex items-center gap-1 font-semibold"><RouteIcon className="h-4 w-4" />Distance to your delivery point</div>
        {!delivery ? (
          <p className="text-muted-foreground">Set a delivery location on the Browse page to see distance.</p>
        ) : !hasCoords ? (
          <p className="text-muted-foreground">This listing has no map location{crop.district ? ` — it is in ${crop.district} district` : ""}.</p>
        ) : route.isLoading ? (
          <p className="flex items-center gap-1 text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Calculating road distance…</p>
        ) : route.data ? (
          <p><b>{route.data.distanceKm} km</b> by road · about {route.data.durationMin} min drive <span className="text-xs text-muted-foreground">(Google Maps{crop.location_precision === "district" ? ", from district centre" : ""})</span></p>
        ) : (
          <p className="text-muted-foreground">Road route unavailable. Straight-line ≈ {Math.round(haversineKm({ lat: crop.lat!, lng: crop.lng! }, delivery))} km.</p>
        )}
      </section>

      <section className="space-y-2 border-t pt-4">
        <Button variant={selected ? "secondary" : "default"} className="w-full" onClick={onToggle}>
          {selected ? "Remove from combined shipment" : "Add to combined shipment"}
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
              Quantity (kg)
            </label>
            <Input
              type="number"
              min={1}
              max={Number(crop.quantity_kg)}
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              aria-label="Quantity for offer request"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
              Offer price (₹/kg)
            </label>
            <Input
              type="number"
              step="0.01"
              min={minOfferFloor}
              value={offerPrice}
              onChange={(e) => setOfferPrice(Number(e.target.value))}
              aria-label="Offer price per kg"
            />
          </div>
        </div>
        {offerTooLow && (
          <p className="text-xs text-destructive">
            Offer price must be at least {inr(minOfferFloor)}/kg.
          </p>
        )}
        <Button
          variant="outline"
          className="w-full"
          disabled={busy || qty <= 0 || qty > Number(crop.quantity_kg) || offerTooLow}
          onClick={() => onRequestOffer(qty, offerPrice)}
        >
          Send offer ({kg(qty || 0)} at ₹{Number.isFinite(offerPrice) ? offerPrice : crop.price_per_kg}/kg)
        </Button>
        <p className="text-xs text-muted-foreground">Sends a purchase offer directly to this farmer. Use the combined shipment to aggregate several listings.</p>
      </section>

      {others.length > 0 && (
        <section className="space-y-2 border-t pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">More from {farmerName}</h3>
          <ul className="divide-y rounded-md border">
            {others.map((o) => (
              <li key={o.id}>
                <button type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => onOpenOther(o.id)}>
                  <span><b>{o.name}</b> <span className="text-xs text-muted-foreground">{o.quality}</span></span>
                  <span className="text-xs">{kg(Number(o.quantity_kg))} · {inr(Number(o.price_per_kg))}/kg</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

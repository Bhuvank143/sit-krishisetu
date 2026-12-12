import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Crosshair, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PhotoInput, VideoInput, type PhotoValue, type VideoValue } from "@/components/app/EvidenceInputs";
import {
  KARNATAKA_DISTRICTS,
  inferDistrictFromLocation,
  validateDistrictVillageConsistency,
} from "@/lib/districts";
import { extFor, removeEvidenceFiles, uploadEvidence } from "@/lib/evidence";
import { approxCoordsForPlace, coarsen } from "@/lib/geo";
import { geocodePlace } from "@/lib/maps.functions";
import {
  fetchReferenceLookup,
  LISTING_MAX_DELTA_INR,
  LISTING_SUGGESTED_DELTA_INR,
  marketsQuery,
} from "@/lib/data";
import { canonicalDistrict } from "@/lib/karnataka-markets";
import {
  formatReportingTypeLabel,
  formatUnitSuffix,
  validateListingPrice,
} from "@/lib/pricing";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { demoGeocodePlace } from "@/lib/demo/fallbacks";
import { addDemoDemand, addDemoVehicle, publishDemoCropListing, runDemoRpc } from "@/lib/demo/store";
import { useT } from "@/lib/i18n";
import { primeSpeechEngine, type PublishedCropSummary } from "@/lib/voice-announcement";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function useFormDialog(defaultOpen = false) {
  const [open, setOpen] = useState(defaultOpen);
  const [busy, setBusy] = useState(false);
  return { open, setOpen, busy, setBusy };
}

const selectCls = "h-9 w-full rounded-md border border-input bg-card px-2 text-sm";

type Uploaded = { photo?: string; video?: string };
type Step = { label: string; pct: number } | null;

export function AddCropDialog({
  userId,
  location,
  trigger,
  defaultOpen,
  onPublished,
}: {
  userId: string;
  location: string;
  trigger: ReactNode;
  defaultOpen?: boolean | undefined;
  onPublished?: (published: PublishedCropSummary) => void;
}) {
  const d = useFormDialog(defaultOpen);
  const qc = useQueryClient();
  const [photo, setPhoto] = useState<PhotoValue | null>(null);
  const [video, setVideo] = useState<VideoValue | null>(null);
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [step, setStep] = useState<Step>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [cropName, setCropName] = useState("");
  const [district, setDistrict] = useState(() => inferDistrictFromLocation(location) ?? "");
  const [village, setVillage] = useState(location);
  const [locationResetHint, setLocationResetHint] = useState<string | null>(null);
  const [preferredMarketId, setPreferredMarketId] = useState("");
  const [price, setPrice] = useState("");
  const lastAutoRefSig = useRef<string>("");

  function handleDistrictChange(nextDistrict: string) {
    setDistrict(nextDistrict);
    setPreferredMarketId("");
    setGps(null);
    const check = validateDistrictVillageConsistency(nextDistrict, village);
    if (!check.valid && village.trim()) {
      setVillage("");
      setLocationResetHint(`Cleared "${village.trim()}" because it does not match ${nextDistrict}. Enter a village or town in ${nextDistrict}.`);
    } else {
      setLocationResetHint(null);
    }
  }

  const { data: allMarkets = [] } = useQuery({
    ...marketsQuery,
    enabled: d.open,
  });

  const districtMarkets = useMemo(
    () =>
      district
        ? allMarkets.filter(
            (m) =>
              !m.is_demo &&
              canonicalDistrict(m.district) === canonicalDistrict(district),
          )
        : [],
    [allMarkets, district],
  );

  const ref = useQuery({
    queryKey: ["crop_reference", cropName.trim().toLowerCase(), district, preferredMarketId],
    enabled: d.open && cropName.trim().length > 1 && !!district,
    staleTime: 5 * 60_000,
    queryFn: () => fetchReferenceLookup(cropName, district, preferredMarketId || null),
  });

  // Automatically suggest modal + ₹1/kg when crop, district, or selected reference market changes
  useEffect(() => {
    const sig = `${cropName.trim().toLowerCase()}|${district}|${preferredMarketId}`;
    if (!ref.data) return;
    if (ref.data.available) {
      if (lastAutoRefSig.current !== sig) {
        lastAutoRefSig.current = sig;
        setPrice(String(ref.data.reference.suggested_price_per_kg));
      }
    } else if (lastAutoRefSig.current !== sig) {
      lastAutoRefSig.current = sig;
      setPrice("");
    }
  }, [ref.data, cropName, district, preferredMarketId]);

  // Listing id + files already stored, so a retry never re-uploads or duplicates.
  const cropIdRef = useRef<string>(crypto.randomUUID());
  const uploadedRef = useRef<Uploaded>({});

  function reset() {
    setPhoto(null);
    setVideo(null);
    setGps(null);
    setStep(null);
    setFailure(null);
    setCropName("");
    setDistrict(inferDistrictFromLocation(location) ?? "");
    setVillage(location);
    setLocationResetHint(null);
    setPreferredMarketId("");
    setPrice("");
    lastAutoRefSig.current = "";
    cropIdRef.current = crypto.randomUUID();
    uploadedRef.current = {};
  }

  function onOpenChange(open: boolean) {
    if (!open && d.busy) return; // don't close mid-upload
    if (!open) {
      // Clean up files that were uploaded for a listing that was never published.
      const left = Object.values(uploadedRef.current).filter(Boolean) as string[];
      if (left.length) void removeEvidenceFiles(left);
      reset();
    }
    d.setOpen(open);
  }

  function useMyLocation() {
    if (!navigator.geolocation) { toast.error("Location isn't available in this browser."); return; }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setGps(coarsen({ lat: p.coords.latitude, lng: p.coords.longitude })); setGpsBusy(false); },
      () => { toast.error("Location permission was not granted."); setGpsBusy(false); },
      { enableHighAccuracy: false, timeout: 15000 },
    );
  }

  // Invalidate stored uploads when the farmer changes the file after a failed attempt.
  function changePhoto(v: PhotoValue | null) {
    if (uploadedRef.current.photo) { void removeEvidenceFiles([uploadedRef.current.photo]); delete uploadedRef.current.photo; }
    setPhoto(v);
  }
  function changeVideo(v: VideoValue | null) {
    if (uploadedRef.current.video) { void removeEvidenceFiles([uploadedRef.current.video]); delete uploadedRef.current.video; }
    setVideo(v);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    primeSpeechEngine();
    const f = new FormData(e.currentTarget);
    const cropId = cropIdRef.current;
    const area = village.trim();
    const locCheck = validateDistrictVillageConsistency(district, area);
    if (!locCheck.valid) {
      setFailure(locCheck.error);
      return;
    }
    if (!ref.data) {
      setFailure("Reference price is still loading or unavailable. Select a valid crop and district.");
      return;
    }
    const priceCheck = validateListingPrice(Number(price), ref.data);
    if (!priceCheck.valid) {
      setFailure(priceCheck.error);
      return;
    }
    const referenceMarketId = ref.data.available ? ref.data.reference.market_id : null;
    d.setBusy(true);
    setFailure(null);
    try {
      // 1. Location: approximate farm GPS if the farmer chose it, otherwise geocode village/district.
      let lat: number | null = null, lng: number | null = null, precision: string | null = null;
      if (gps) {
        ({ lat, lng } = gps);
        precision = "farm_approx";
      } else {
        setStep({ label: "Finding listing area on the map", pct: 0 });
        try {
          const q = [area, district, "Karnataka"].filter(Boolean).join(", ");
          const g = isLocalDemoEnabled()
            ? demoGeocodePlace(q) ?? demoGeocodePlace(`${district}, Karnataka`)
            : await geocodePlace({ data: { query: q } });
          if (g) { lat = g.lat; lng = g.lng; precision = g.precision; }
          else {
            const fallback = approxCoordsForPlace(district);
            if (fallback) { lat = fallback.lat; lng = fallback.lng; precision = "district"; }
            else toast.warning("Couldn't place this area on the map — buyers will still see it in the list.");
          }
        } catch {
          toast.warning("Map lookup failed — the listing will appear in the list without a map pin.");
        }
      }

      // 2. Upload evidence files (each must finish before the listing is published).
      const evidence: Array<{ kind: string; path: string; duration_seconds?: number }> = [];
      if (photo) {
        let path = uploadedRef.current.photo;
        if (!path) {
          path = `${userId}/${cropId}/photo-${Date.now()}.${extFor(photo.mime)}`;
          setStep({ label: "Uploading photo", pct: 0 });
          await uploadEvidence(path, photo.blob, photo.mime, (pct) => setStep({ label: "Uploading photo", pct }));
          uploadedRef.current.photo = path;
        }
        evidence.push({ kind: "photo", path });
      }
      if (video) {
        let path = uploadedRef.current.video;
        if (!path) {
          path = `${userId}/${cropId}/video-${Date.now()}.${extFor(video.mime)}`;
          setStep({ label: "Uploading video", pct: 0 });
          await uploadEvidence(path, video.blob, video.mime, (pct) => setStep({ label: "Uploading video", pct }));
          uploadedRef.current.video = path;
        }
        evidence.push({ kind: "video", path, duration_seconds: Math.round(video.duration * 10) / 10 });
      }

      // 3. Publish listing + evidence atomically.
      setStep({ label: "Publishing listing", pct: 100 });
      const cropPayload = {
        id: cropId,
        name: String(f.get("name")).trim(),
        quantity_kg: Number(f.get("qty")),
        price_per_kg: Number(f.get("price")),
        quality: String(f.get("quality")) || "Grade A",
        location: area,
        district,
        available_from: String(f.get("date")),
        harvest_date: String(f.get("harvest") || ""),
        lat,
        lng,
        location_precision: precision,
        reference_market_id: referenceMarketId,
      };
      if (isLocalDemoEnabled()) {
        publishDemoCropListing(cropPayload, evidence);
      } else {
        const { error } = await supabase.rpc("publish_crop_listing", {
          _crop: cropPayload,
          _evidence: evidence,
        });
        if (error) throw new Error(error.message);
      }

      uploadedRef.current = {};
      toast.success(video ? "Crop listed with video evidence" : "Crop listed");
      qc.invalidateQueries({ queryKey: ["crops"] });
      qc.invalidateQueries({ queryKey: ["crop_evidence"] });
      const publishedSummary: PublishedCropSummary = {
        id: cropPayload.id,
        name: cropPayload.name,
        quantity_kg: cropPayload.quantity_kg,
        price_per_kg: cropPayload.price_per_kg,
        district: cropPayload.district,
        location: cropPayload.location,
        lat: cropPayload.lat,
        lng: cropPayload.lng,
        unit: activeRef?.unit ?? "INR/kg",
        publishNonce: Date.now(),
      };
      d.setBusy(false);
      reset();
      d.setOpen(false);
      onPublished?.(publishedSummary);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "Something went wrong");
      setStep(null);
      d.setBusy(false);
    }
  }

  const t = useT();
  const lookup = ref.data;
  const activeRef = lookup?.available ? lookup.reference : null;
  const modalPrice = activeRef?.price_per_kg ?? null;
  const suggestedPrice = activeRef?.suggested_price_per_kg ?? null;
  const maxPrice = activeRef?.max_permitted_price_per_kg ?? null;
  const priceNum = Number(price);
  const priceValidation =
    lookup && price !== "" ? validateListingPrice(priceNum, lookup) : null;
  const priceInvalid = Boolean(
    (priceValidation && !priceValidation.valid) || (lookup && !lookup.available),
  );
  const villageSuggestions = useMemo(
    () =>
      Array.from(
        new Set(
          districtMarkets
            .map((m) => m.taluk || m.district)
            .filter(Boolean),
        ),
      ),
    [districtMarkets],
  );
  const locationCheck = district
    ? validateDistrictVillageConsistency(district, village)
    : null;
  const locationInvalid = Boolean(
    district && village.trim() && locationCheck && !locationCheck.valid,
  );
  const canSubmit = Boolean(
    activeRef &&
      price !== "" &&
      priceValidation?.valid &&
      !locationInvalid &&
      village.trim().length > 0 &&
      !ref.isFetching &&
      !d.busy,
  );

  return (
    <Dialog open={d.open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[94vh] overflow-y-auto p-4 sm:max-w-4xl sm:p-5">
        <DialogHeader><DialogTitle>{t("List a crop")}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          {/* Left: crop details and price */}
          <div className="min-w-0 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("Crop details")}</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Crop")}><Input name="name" required placeholder="e.g. Banana" value={cropName} onChange={(e) => setCropName(e.target.value)} list="crop-options" /></Field>
              <Field label={t("Quality / grade")}><Input name="quality" defaultValue="Grade A" list="grade-options" /></Field>
              <Field label={activeRef?.unit === "INR/piece" ? t("Quantity (pieces)") : t("Quantity (kg)")}>
                <Input name="qty" type="number" min="1" step="any" required />
              </Field>
              <Field label={`${t("Your listing price")} (₹${formatUnitSuffix(activeRef?.unit)})`}>
                <Input
                  name="price"
                  type="number"
                  step="0.01"
                  min={0.01}
                  max={maxPrice ?? undefined}
                  required
                  disabled={!activeRef}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  aria-invalid={priceInvalid}
                />
              </Field>
            </div>
            <datalist id="grade-options"><option value="Grade A" /><option value="Grade B" /><option value="Grade C" /><option value="Export quality" /></datalist>
            <datalist id="crop-options">{["Banana", "Tomato", "Coconut", "Onion", "Potato", "Sugarcane", "Ragi", "Arecanut", "Maize", "Paddy"].map((c) => <option key={c} value={c} />)}</datalist>

            <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{t("Reference price")}</span>
                {activeRef ? (
                  <span
                    className={
                      activeRef.is_demo
                        ? "rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900"
                        : "rounded bg-tint-green px-1.5 py-0.5 text-[11px] font-bold text-tint-green-fg"
                    }
                  >
                    {activeRef.is_demo
                      ? "INDICATIVE ESTIMATE (NOT OFFICIAL)"
                      : formatReportingTypeLabel(activeRef.reporting_type).toUpperCase()}
                  </span>
                ) : lookup && !lookup.available ? (
                  <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[11px] font-bold text-destructive">
                    REFERENCE UNAVAILABLE
                  </span>
                ) : null}
              </div>

              {district && districtMarkets.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Reference market in {district}</Label>
                  <select
                    className="h-8 w-full rounded-md border border-input bg-card px-2 text-xs"
                    value={preferredMarketId}
                    onChange={(e) => setPreferredMarketId(e.target.value)}
                  >
                    <option value="">Auto (Latest valid yard in {district})</option>
                    {districtMarkets.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!cropName.trim() || !district ? (
                <p className="text-xs text-muted-foreground">
                  Choose the crop and district to load the official modal reference price and permitted listing cap (+₹{LISTING_MAX_DELTA_INR}/kg).
                </p>
              ) : ref.isFetching ? (
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />Loading reference modal price…
                </p>
              ) : ref.isError ? (
                <p className="text-xs text-destructive">
                  Could not verify reference price ({(ref.error as Error).message}). Publishing is blocked until a valid reference loads.
                </p>
              ) : activeRef ? (
                <div className="space-y-2 text-xs">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <div className="text-muted-foreground">Modal price</div>
                      <div className="text-base font-bold">
                        ₹{modalPrice}
                        {formatUnitSuffix(activeRef.unit)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Suggested (+₹{LISTING_SUGGESTED_DELTA_INR})</div>
                      <div className="text-base font-bold text-primary">
                        ₹{suggestedPrice}
                        {formatUnitSuffix(activeRef.unit)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Max allowed (+₹{LISTING_MAX_DELTA_INR})</div>
                      <div className={priceInvalid ? "text-base font-bold text-destructive" : "text-base font-bold"}>
                        ₹{maxPrice}
                        {formatUnitSuffix(activeRef.unit)}
                      </div>
                    </div>
                  </div>
                  <div className="rounded border bg-card px-2.5 py-1.5 text-[11px] text-muted-foreground">
                    <div>
                      <b className="text-foreground">Reference market:</b> {activeRef.market_name}
                      {activeRef.variety ? ` (${activeRef.variety})` : ""}
                      {activeRef.original_modal_price != null
                        ? ` · Orig ₹${activeRef.original_modal_price.toLocaleString("en-IN")} ${activeRef.original_unit ?? ""}`
                        : ""}
                    </div>
                    <div>
                      <b className="text-foreground">Source:</b> {activeRef.source} ·{" "}
                      {activeRef.is_demo || !activeRef.price_date ? (
                        <span>Indicative presentation fallback (no official report date)</span>
                      ) : (
                        <>
                          <b className="text-foreground">Reporting date:</b>{" "}
                          {new Date(`${activeRef.price_date}T00:00:00`).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </>
                      )}
                      {activeRef.min_price_per_kg != null && activeRef.max_price_per_kg != null
                        ? ` · Market range: ₹${activeRef.min_price_per_kg}–₹${activeRef.max_price_per_kg}${formatUnitSuffix(activeRef.unit)}`
                        : ""}
                    </div>
                  </div>
                  {priceValidation && !priceValidation.valid && (
                    <div className="flex items-start gap-1.5 rounded border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-destructive">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{priceValidation.error}</span>
                    </div>
                  )}
                </div>
              ) : lookup && !lookup.available ? (
                <div className="flex items-start gap-2 rounded border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">Listing blocked: reference price unavailable</div>
                    <p className="mt-0.5">{lookup.message}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Available from")}><Input name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></Field>
              <Field label={t("Harvest date (optional)")}><Input name="harvest" type="date" /></Field>
            </div>
          </div>

          {/* Right: location and evidence */}
          <div className="min-w-0 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("Location and evidence")}</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("District")}>
                <select
                  name="district"
                  required
                  className={selectCls}
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                >
                  <option value="" disabled>Select district</option>
                  {KARNATAKA_DISTRICTS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </Field>
              <Field label={t("Village / pickup area")}>
                <Input
                  name="location"
                  required
                  value={village}
                  onChange={(e) => {
                    setVillage(e.target.value);
                    setLocationResetHint(null);
                  }}
                  list="district-villages"
                  aria-invalid={locationInvalid}
                  placeholder={district ? `Town or village in ${district}` : "Village or town"}
                />
              </Field>
            </div>
            <datalist id="district-villages">
              {villageSuggestions.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            {locationResetHint && (
              <p className="text-xs text-amber-700">{locationResetHint}</p>
            )}
            {locationInvalid && locationCheck && !locationCheck.valid && (
              <p className="text-xs text-destructive">{locationCheck.error}</p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {gps ? (
                <>
                  <span>Farm location: approximate area (rounded to ~1 km).</span>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setGps(null)}>Use village instead</Button>
                </>
              ) : (
                <>
                  <span>Map pin uses your village. You can share an approximate farm area instead.</span>
                  <Button type="button" size="sm" variant="outline" onClick={useMyLocation} disabled={gpsBusy}>
                    {gpsBusy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Crosshair className="mr-1 h-3.5 w-3.5" />}Use my farm location
                  </Button>
                </>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
              <PhotoInput value={photo} onChange={changePhoto} />
              <VideoInput value={video} onChange={changeVideo} />
            </div>
            <ul className="grid list-disc grid-cols-1 gap-x-4 pl-4 text-xs text-muted-foreground sm:grid-cols-2">
              {["Record the actual crop.", "Show the overall harvest.", "Move closer to show crop quality.", "Show visible damage honestly.", "Keep the camera steady.", "Avoid uploading unrelated videos."].map((x) => <li key={x}>{t(x)}</li>)}
            </ul>
            <p className="text-xs text-muted-foreground">Evidence helps buyers inspect your crop. It is not a quality certificate.</p>
          </div>

          {step && (
            <div className="space-y-1 md:col-span-2">
              <div className="flex justify-between text-xs"><span>{step.label}</span><span>{step.pct}%</span></div>
              <Progress value={step.pct} />
            </div>
          )}
          {failure && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive md:col-span-2">
              {failure}. Nothing was published — fix it and press the button again.
            </div>
          )}
          <Button type="submit" className="md:col-span-2" disabled={!canSubmit}>
            {d.busy ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" />Working…</> : failure ? "Retry and publish" : t("Publish listing")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PostDemandDialog({ userId, location, trigger }: { userId: string; location: string; trigger: ReactNode }) {
  const d = useFormDialog();
  const qc = useQueryClient();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    primeSpeechEngine();
    const f = new FormData(e.currentTarget);
    const payload = {
      buyer_id: userId,
      crop_name: String(f.get("crop")).trim(),
      quantity_kg: Number(f.get("qty")),
      target_price_per_kg: Number(f.get("price")),
      delivery_location: String(f.get("location")).trim(),
      needed_by: (f.get("date") as string) || null,
    };
    d.setBusy(true);
    if (isLocalDemoEnabled()) {
      addDemoDemand(payload);
      d.setBusy(false);
      toast.success("Demand posted — farmers can now see it");
      qc.invalidateQueries({ queryKey: ["demands"] });
      d.setOpen(false);
      return;
    }
    const { error } = await supabase.from("demands").insert(payload);
    d.setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Demand posted — farmers can now see it");
    qc.invalidateQueries({ queryKey: ["demands"] });
    d.setOpen(false);
  }
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Post a demand</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Crop needed"><Input name="crop" required placeholder="e.g. Tomato" /></Field>
          <Field label="Quantity (kg)"><Input name="qty" type="number" min="1" step="any" required /></Field>
          <Field label="Offer price (₹ / kg)"><Input name="price" type="number" min="0" step="any" required /></Field>
          <Field label="Needed by"><Input name="date" type="date" /></Field>
          <div className="sm:col-span-2"><Field label="Delivery location"><Input name="location" required defaultValue={location} /></Field></div>
          <Button type="submit" className="sm:col-span-2" disabled={d.busy}>Post demand</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function VehicleDialog({ userId, trigger }: { userId: string; trigger: ReactNode }) {
  const d = useFormDialog();
  const qc = useQueryClient();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    primeSpeechEngine();
    const f = new FormData(e.currentTarget);
    const baseLocation = String(f.get("base_location") ?? "").trim();
    const baseDistrict = String(f.get("base_district") ?? "").trim();
    const approx = approxCoordsForPlace([baseLocation, baseDistrict].filter(Boolean).join(", "));
    const payload = {
      transporter_id: userId,
      vehicle_type: String(f.get("type")).trim(),
      registration: String(f.get("reg")).trim() || null,
      capacity_kg: Number(f.get("cap")),
      rate_per_km: Number(f.get("rate")),
      base_location: baseLocation || null,
      base_district: baseDistrict || null,
      base_lat: approx?.lat ?? null,
      base_lng: approx?.lng ?? null,
    };
    d.setBusy(true);
    if (isLocalDemoEnabled()) {
      addDemoVehicle(payload);
      d.setBusy(false);
      toast.success("Vehicle added");
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      d.setOpen(false);
      return;
    }
    const { error } = await supabase.from("vehicles").insert(payload);
    d.setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Vehicle added");
    qc.invalidateQueries({ queryKey: ["vehicles"] });
    d.setOpen(false);
  }
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add vehicle</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Vehicle type"><Input name="type" required placeholder="e.g. Tata Ace" /></Field>
          <Field label="Registration"><Input name="reg" placeholder="KA 11 AB 1234" /></Field>
          <Field label="Capacity (kg)"><Input name="cap" type="number" min="1" required /></Field>
          <Field label="Rate (₹ / km)"><Input name="rate" type="number" min="0" step="any" required /></Field>
          <Field label="Base district">
            <select name="base_district" defaultValue="" className={selectCls}>
              <option value="">Optional</option>
              {KARNATAKA_DISTRICTS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </Field>
          <Field label="Base town / area"><Input name="base_location" placeholder="e.g. Mandya" /></Field>
          <Button type="submit" className="sm:col-span-2" disabled={d.busy}>Add vehicle</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Run an RPC with toast feedback and refresh orders. */
export function useRpc() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  async function run(key: string, fn: string, args: Record<string, unknown>, ok: string) {
    setBusy(key);
    const { error } = isLocalDemoEnabled()
      ? runDemoRpc(fn, args)
      : await supabase.rpc(fn as never, args as never);
    setBusy(null);
    if (error) {
      toast.error(error.message);
      return false;
    }
    toast.success(ok);
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["crops"] });
    qc.invalidateQueries({ queryKey: ["transport_requests"] });
    qc.invalidateQueries({ queryKey: ["vehicles"] });
    qc.invalidateQueries({ queryKey: ["transport_groups"] });
    return true;
  }
  return { run, busy };
}

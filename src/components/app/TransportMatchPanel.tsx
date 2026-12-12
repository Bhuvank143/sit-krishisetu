import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Clock, MapPin, Route as RouteIcon, Truck, Users } from "lucide-react";
import { Empty, Panel } from "@/components/app/bits";
import { useRpc } from "@/components/app/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  inr,
  kg,
  type Market,
  type TransportGroup,
  type Vehicle,
} from "@/lib/data";
import { approxCoordsForPlace, type LatLng } from "@/lib/geo";
import type { RouteInfo } from "@/lib/maps.functions";
import { shareByWeight } from "@/lib/recommend";
import {
  matchVehiclesForMarket,
  type MatchedVehicle,
  type TransporterSummary,
} from "@/lib/transport-match";
import { cn } from "@/lib/utils";

type Props = {
  market: Market | null;
  cropId: string | null;
  cropName: string;
  quantityKg: number;
  origin: LatLng | null;
  originLabel: string;
  roadRoute: RouteInfo | null;
  vehicles: Vehicle[];
  profiles: Record<string, TransporterSummary>;
  transportGroups: TransportGroup[];
};

export function TransportMatchPanel({
  market,
  cropId,
  cropName,
  quantityKg,
  origin,
  originLabel,
  roadRoute,
  vehicles,
  profiles,
  transportGroups,
}: Props) {
  const { run, busy } = useRpc();
  const [bookingTarget, setBookingTarget] = useState<MatchedVehicle | null>(null);
  const [preferredDate, setPreferredDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pickupText, setPickupText] = useState(originLabel);
  const [note, setNote] = useState("");
  const [bookedRequest, setBookedRequest] = useState(false);

  const resolvedOrigin = useMemo<LatLng>(() => {
    if (origin) return origin;
    const approx = approxCoordsForPlace(originLabel);
    return approx ? { lat: approx.lat, lng: approx.lng } : { lat: 12.5218, lng: 76.8951 };
  }, [origin, originLabel]);

  const matched = useMemo(() => {
    if (!market) return [];
    return matchVehiclesForMarket({
      vehicles,
      profiles,
      origin: resolvedOrigin,
      market,
      quantityKg: quantityKg > 0 ? quantityKg : 500,
      roadRoute,
    });
  }, [market, vehicles, profiles, resolvedOrigin, quantityKg, roadRoute]);

  const matchingGroups = useMemo(() => {
    if (!market) return [];
    return transportGroups.filter(
      (g) => g.destination_market_id === market.id && g.status === "open",
    );
  }, [market, transportGroups]);

  async function submitRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!market || !bookingTarget) return;
    const qty = quantityKg > 0 ? quantityKg : 500;
    const ok = await run(
      `book-${bookingTarget.vehicle.id}`,
      "request_vehicle_transport",
      {
        _market_id: market.id,
        _vehicle_id: bookingTarget.vehicle.id,
        _crop_id: cropId,
        _crop_name: cropName.trim() || "Produce",
        _quantity_kg: qty,
        _pickup_location: pickupText.trim() || originLabel || "Farm gate",
        _pickup_lat: resolvedOrigin.lat,
        _pickup_lng: resolvedOrigin.lng,
        _preferred_date: preferredDate,
        _estimated_distance_km: bookingTarget.marketDistanceKm,
        _estimated_duration_min: bookingTarget.expectedDurationMin,
        _estimated_fare: bookingTarget.estimatedFare,
        _note: note.trim() || null,
      },
      "Transport request sent to transporter",
    );
    if (ok) {
      setBookedRequest(true);
      setBookingTarget(null);
      setNote("");
    }
  }

  return (
    <Panel
      title={market ? `Available Transport to ${market.name}` : "Available Transport"}
      action={
        bookedRequest ? (
          <Link to="/farmer/orders" className="text-xs font-semibold text-primary hover:underline">
            Track in Orders & Transport →
          </Link>
        ) : undefined
      }
    >
      {!market ? (
        <Empty>
          Select a market from the map or recommendations above to see matching transporters.
        </Empty>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Showing vehicles for <b>{kg(quantityKg > 0 ? quantityKg : 500)}</b> of{" "}
              <b>{cropName || "produce"}</b> → <b>{market.name}</b>
            </span>
            {matched[0] && (
              <span className="inline-flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <RouteIcon className="h-3.5 w-3.5" />
                  {matched[0].marketDistanceKm} km
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  ~{matched[0].expectedDurationMin} min
                </span>
              </span>
            )}
          </div>

          {bookedRequest && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-tint-green/50 px-3 py-2.5 text-sm text-tint-green-fg">
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4" />
                Request sent! Track status in Orders & Transport.
              </span>
              <Button asChild size="sm" variant="outline">
                <Link to="/farmer/orders">View requests</Link>
              </Button>
            </div>
          )}

          {matched.length === 0 ? (
            <Empty>No available vehicles registered right now.</Empty>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {matched.map((item, idx) => {
                const tp = item.transporter;
                const transporterName =
                  tp?.business_name || tp?.display_name || "Transporter";
                const baseArea =
                  item.vehicle.base_location || item.vehicle.base_district || tp?.location;
                const isTop = idx === 0 && item.fitsSingleTrip;

                return (
                  <div
                    key={item.vehicle.id}
                    className={cn(
                      "flex flex-col justify-between rounded-xl border bg-card p-5",
                      isTop && "border-primary bg-accent/15",
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold">{item.vehicle.vehicle_type}</span>
                            <span className="rounded-full bg-tint-green px-2 py-0.5 text-[11px] font-semibold text-tint-green-fg">
                              Available
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {transporterName}
                            {item.vehicle.registration ? ` · ${item.vehicle.registration}` : ""}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-display text-xl font-extrabold text-primary">
                            {inr(item.estimatedFare)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Est. ({inr(Number(item.vehicle.rate_per_km))}/km)
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-xs">
                        <div>
                          <div className="text-muted-foreground">Capacity</div>
                          <b className="text-sm">{kg(Number(item.vehicle.capacity_kg))}</b>
                          <div className="text-[11px] text-muted-foreground">
                            {item.fitsSingleTrip ? `${item.utilizationPct}% load` : `${item.trips} trips`}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Transporter</div>
                          <b className="text-sm">
                            {item.pickupDistanceKm != null ? `${item.pickupDistanceKm} km` : "Nearby"}
                          </b>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {baseArea || "Local"}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Trip time</div>
                          <b className="text-sm">~{item.expectedDurationMin} min</b>
                          <div className="text-[11px] text-muted-foreground">
                            {item.marketDistanceKm} km {item.distanceSource === "google_routes" ? "road" : "est."}
                          </div>
                        </div>
                      </div>
                      {item.reasons.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.reasons.map((r) => (
                            <span
                              key={r}
                              className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/80"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <Button
                      className="mt-4 w-full"
                      variant={isTop ? "default" : "outline"}
                      onClick={() => {
                        setPickupText(originLabel || "Mandya");
                        setBookingTarget(item);
                      }}
                    >
                      <Truck className="mr-2 h-4 w-4" />
                      Request Transport
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {matchingGroups.length > 0 && (
            <div className="space-y-2 border-t pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                Shared group trips heading to {market.name}
              </div>
              <ul className="divide-y rounded-lg border">
                {matchingGroups.map((g) => {
                  const totalLoad = g.transport_group_members.reduce(
                    (s, m) => s + Number(m.quantity_kg),
                    0,
                  );
                  const totalCost = Number(g.total_cost ?? Math.round(g.distance_km * g.rate_per_km));
                  const myQty = quantityKg > 0 ? quantityKg : 500;
                  const estShare = shareByWeight(totalCost, myQty, totalLoad + myQty);
                  return (
                    <li
                      key={g.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-foreground">
                          {g.vehicle_type} · {g.crop_name}
                        </div>
                        <div className="inline-flex items-center gap-1 text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {g.pickup_label} · {new Date(g.departure_date).toLocaleDateString("en-IN")} ·{" "}
                          {kg(totalLoad)}/{kg(Number(g.vehicle_capacity_kg))}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-foreground">Est. share {inr(estShare)}</div>
                        <div className="text-muted-foreground">of {inr(totalCost)}</div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      <Dialog open={!!bookingTarget} onOpenChange={(o) => !o && setBookingTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Transport</DialogTitle>
          </DialogHeader>
          {bookingTarget && market && (
            <form onSubmit={submitRequest} className="space-y-3 text-sm">
              <div className="space-y-1 rounded-lg bg-muted/60 p-3 text-xs">
                <div className="font-bold text-foreground">
                  {bookingTarget.vehicle.vehicle_type} (
                  {bookingTarget.transporter?.business_name ||
                    bookingTarget.transporter?.display_name ||
                    "Transporter"}
                  )
                </div>
                <div className="text-muted-foreground">
                  {pickupText || originLabel || "Your farm"} → <b>{market.name}</b> (
                  {bookingTarget.marketDistanceKm} km, ~{bookingTarget.expectedDurationMin} min)
                </div>
                <div className="text-muted-foreground">
                  {kg(quantityKg > 0 ? quantityKg : 500)} of {cropName || "produce"} · Est. fare{" "}
                  <b className="text-foreground">{inr(bookingTarget.estimatedFare)}</b>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="tr-pickup">Pickup location</Label>
                <Input
                  id="tr-pickup"
                  required
                  value={pickupText}
                  onChange={(e) => setPickupText(e.target.value)}
                  placeholder="Village or farm gate landmark"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tr-date">Preferred pickup date</Label>
                <Input
                  id="tr-date"
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tr-note">Note for transporter (optional)</Label>
                <Input
                  id="tr-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Morning 6 AM pickup, crates ready"
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={busy === `book-${bookingTarget.vehicle.id}`}
              >
                Send Transport Request
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

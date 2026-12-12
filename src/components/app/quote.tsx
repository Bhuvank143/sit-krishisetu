import { useState } from "react";
import { CalendarDays, Check, MapPin, Truck, Users, X } from "lucide-react";
import { CropThumb, StatusBadge } from "@/components/app/bits";
import { useRpc } from "@/components/app/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  acceptedQty,
  inr,
  kg,
  pickupLocations,
  transportRequestNo,
  type Market,
  type Order,
  type TransportRequest,
  type Vehicle,
} from "@/lib/data";

export function LoadCard({ order, userId, vehicles }: { order: Order; userId: string; vehicles: Vehicle[] }) {
  const mineQ = order.transport_quotes.find((q) => q.transporter_id === userId);
  const [fare, setFare] = useState(mineQ ? String(mineQ.fare) : "");
  const [vehicleId, setVehicleId] = useState(mineQ?.vehicle_id ?? vehicles[0]?.id ?? "");
  const { run, busy } = useRpc();
  const qty = acceptedQty(order);
  const farmers = new Set(order.order_items.filter((i) => i.status === "accepted").map((i) => i.farmer_id)).size;
  const from = pickupLocations(order).join(", ") || "—";
  const fit = vehicles.find((v) => v.id === vehicleId);

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-card p-3 text-sm">
      <CropThumb name={order.crop_name} className="h-14 w-14" />
      <div className="min-w-48 flex-1">
        <div className="flex items-center gap-1 font-bold"><MapPin className="h-3.5 w-3.5" />{from} → {order.delivery_location}</div>
        <div className="text-xs text-muted-foreground">{order.crop_name} · {kg(qty)}</div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3 w-3" />{farmers} farmer{farmers === 1 ? "" : "s"} {farmers > 1 && "(grouped)"}</div>
        {mineQ && <div className="mt-1 text-xs font-semibold text-tint-blue-fg">Your quote: {inr(Number(mineQ.fare))}{farmers > 1 && ` (≈ ${inr(Number(mineQ.fare) / farmers)} per farmer)`}</div>}
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(order.id, "submit_quote", { _order_id: order.id, _fare: Number(fare), _vehicle_id: vehicleId || null, _note: null }, mineQ ? "Quote updated" : "Quote sent to buyer");
        }}
      >
        {vehicles.length > 0 && (
          <select className="h-9 rounded-md border bg-card px-2 text-sm" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} aria-label="Vehicle">
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.vehicle_type} ({kg(Number(v.capacity_kg))})</option>)}
          </select>
        )}
        <Input type="number" min={0} required className="h-9 w-28" placeholder="Fare ₹" value={fare} onChange={(e) => setFare(e.target.value)} aria-label="Fare" />
        <Button size="sm" type="submit" disabled={busy === order.id}>{mineQ ? "Update" : "Accept & Quote"}</Button>
      </form>
      {fit && qty > Number(fit.capacity_kg) && <div className="w-full text-xs text-destructive">Load exceeds this vehicle's capacity.</div>}
    </div>
  );
}

export function FarmerTransportRequestCard({
  request,
  farmerName,
  market,
  vehicle,
}: {
  request: TransportRequest;
  farmerName: string;
  market: Market | undefined;
  vehicle: Vehicle | undefined;
}) {
  const { run, busy } = useRpc();
  const isBusy = busy === request.id;

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-card p-3 text-sm">
      <CropThumb name={request.crop_name} className="h-14 w-14" />
      <div className="min-w-48 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">{transportRequestNo(request)}</span>
          <StatusBadge status={request.status} />
        </div>
        <div className="flex items-center gap-1 font-bold">
          <MapPin className="h-3.5 w-3.5" />
          {request.pickup_location || "Farm"} → {market?.name ?? "Market"}
        </div>
        <div className="text-xs text-muted-foreground">
          {request.crop_name} · {kg(Number(request.quantity_kg))} · Farmer: {farmerName}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Truck className="h-3 w-3" />
            {vehicle ? `${vehicle.vehicle_type}${vehicle.registration ? ` (${vehicle.registration})` : ""}` : "Assigned vehicle"}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3 w-3" />
            {new Date(request.preferred_date).toLocaleDateString("en-IN")}
          </span>
          <span>
            Est. {request.estimated_distance_km} km · ~{request.estimated_duration_min} min
          </span>
        </div>
        {request.note && (
          <div className="text-xs italic text-muted-foreground">"{request.note}"</div>
        )}
      </div>
      <div className="flex flex-col items-end gap-2">
        <div className="text-right">
          <div className="font-bold">{inr(Number(request.estimated_fare))}</div>
          <div className="text-[11px] text-muted-foreground">Est. fare</div>
        </div>
        {request.status === "pending" && (
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={isBusy}
              onClick={() =>
                run(
                  request.id,
                  "respond_transport_request",
                  { _request_id: request.id, _accept: true, _note: null },
                  "Transport request accepted",
                )
              }
            >
              <Check className="mr-1 h-3.5 w-3.5" />
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isBusy}
              onClick={() =>
                run(
                  request.id,
                  "respond_transport_request",
                  { _request_id: request.id, _accept: false, _note: null },
                  "Request declined",
                )
              }
            >
              <X className="mr-1 h-3.5 w-3.5" />
              Decline
            </Button>
          </div>
        )}
        {request.status === "accepted" && (
          <Button
            size="sm"
            disabled={isBusy}
            onClick={() =>
              run(
                request.id,
                "advance_farmer_transport",
                { _request_id: request.id, _status: "in_transit" },
                "Trip started",
              )
            }
          >
            Start trip
          </Button>
        )}
        {request.status === "in_transit" && (
          <Button
            size="sm"
            disabled={isBusy}
            onClick={() =>
              run(
                request.id,
                "advance_farmer_transport",
                { _request_id: request.id, _status: "delivered" },
                "Marked as delivered",
              )
            }
          >
            Mark delivered
          </Button>
        )}
      </div>
    </div>
  );
}

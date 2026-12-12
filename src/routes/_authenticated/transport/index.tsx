import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Package, Truck, TrendingUp, CheckCircle2 } from "lucide-react";
import { Banner, Empty, Panel, Stat, StatusBadge } from "@/components/app/bits";
import { VehicleDialog } from "@/components/app/forms";
import { FarmerTransportRequestCard, LoadCard } from "@/components/app/quote";
import { Button } from "@/components/ui/button";
import {
  inr,
  kg,
  marketsQuery,
  ordersQuery,
  profilesQuery,
  transportRequestsQuery,
  vehiclesQuery,
} from "@/lib/data";
import truck from "@/assets/transport-banner.jpg";

export const Route = createFileRoute("/_authenticated/transport/")({
  head: () => ({
    meta: [
      { title: "Transport dashboard — KrishiSetu" },
      { name: "description", content: "Find crop loads near you, quote and manage trips." },
      { property: "og:title", content: "Transport dashboard — KrishiSetu" },
      { property: "og:description", content: "Find crop loads near you, quote and manage trips." },
    ],
  }),
  component: TransportHome,
});

function TransportHome() {
  const { me } = Route.useRouteContext();
  const { data: orders } = useSuspenseQuery(ordersQuery);
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const { data: transportRequests } = useSuspenseQuery(transportRequestsQuery);
  const { data: markets } = useSuspenseQuery(marketsQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);

  const myV = vehicles.filter((v) => v.transporter_id === me.userId);
  const loads = orders.filter((o) => o.status === "aggregating");
  const myRequests = transportRequests.filter((r) => r.transporter_id === me.userId);
  const pendingRequests = myRequests.filter((r) => r.status === "pending");
  const activeRequests = myRequests.filter((r) => ["accepted", "in_transit"].includes(r.status));
  const doneRequests = myRequests.filter((r) => r.status === "delivered");

  const trips = orders.filter((o) => o.transporter_id === me.userId);
  const active = trips.filter((o) => ["confirmed", "in_transit", "arrived"].includes(o.status));
  const done = trips.filter((o) => o.status === "delivered");
  const earnings =
    done.reduce((s, o) => s + Number(o.accepted_fare ?? 0), 0) +
    doneRequests.reduce((s, r) => s + Number(r.estimated_fare ?? 0), 0);
  const v = myV[0];
  const first = (me.profile?.display_name || "").split(" ")[0] || "Partner";

  return (
    <>
      <Banner
        image={truck}
        title={`Welcome, ${first} 👋`}
        subtitle="Find crop transportation opportunities near you."
        action={<VehicleDialog userId={me.userId} trigger={<Button variant="secondary">Add Vehicle</Button>} />}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Package} tint="orange" label="Available Loads" value={loads.length + pendingRequests.length} />
        <Stat icon={Truck} tint="blue" label="Active Trips" value={active.length + activeRequests.length} />
        <Stat icon={TrendingUp} tint="green" label="Total Earnings" value={inr(earnings)} />
        <Stat icon={CheckCircle2} tint="amber" label="Completed Trips" value={done.length + doneRequests.length} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          {pendingRequests.length > 0 && (
            <Panel
              title="Direct Farmer Transport Requests"
              action={<Link to="/transport/loads" className="text-xs font-semibold text-primary">View All →</Link>}
            >
              <div className="space-y-3">
                {pendingRequests.slice(0, 3).map((r) => (
                  <FarmerTransportRequestCard
                    key={r.id}
                    request={r}
                    farmerName={profiles[r.farmer_id]?.display_name || "Farmer"}
                    market={markets.find((m) => m.id === r.market_id)}
                    vehicle={vehicles.find((veh) => veh.id === r.vehicle_id)}
                  />
                ))}
              </div>
            </Panel>
          )}

          <Panel
            title="Buyer Order Requests Near You"
            action={<Link to="/transport/loads" className="text-xs font-semibold text-primary">View All →</Link>}
          >
            {loads.length ? (
              <div className="space-y-3">
                {loads.slice(0, 3).map((o) => (
                  <LoadCard key={o.id} order={o} userId={me.userId} vehicles={myV} />
                ))}
              </div>
            ) : (
              <Empty>No buyer loads waiting for transport right now.</Empty>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="My Vehicle" action={<Link to="/transport/vehicles" className="text-xs font-semibold text-primary">Edit →</Link>}>
            {v ? (
              <div className="flex gap-4">
                <img src={truck} alt="" className="h-20 w-28 rounded-md object-cover" />
                <div className="space-y-1 text-sm">
                  <div className="font-bold">{v.vehicle_type}</div>
                  <div className="text-muted-foreground">Capacity: {kg(Number(v.capacity_kg))}</div>
                  <div className="text-muted-foreground">Rate: {inr(Number(v.rate_per_km))} / km</div>
                  <StatusBadge status={v.available ? "accepted" : "closed"} />
                </div>
              </div>
            ) : (
              <Empty>Add a vehicle so farmers and buyers know what you drive.</Empty>
            )}
          </Panel>
          <Panel title="Active Trips" action={<Link to="/transport/trips" className="text-xs font-semibold text-primary">Manage →</Link>}>
            {active.length + activeRequests.length > 0 ? (
              <ul className="divide-y text-sm">
                {activeRequests.map((r) => {
                  const m = markets.find((mk) => mk.id === r.market_id);
                  return (
                    <li key={r.id} className="flex items-center justify-between py-2">
                      <span>{r.crop_name} → {m?.name ?? "Market"}</span>
                      <StatusBadge status={r.status} />
                    </li>
                  );
                })}
                {active.map((o) => (
                  <li key={o.id} className="flex items-center justify-between py-2">
                    <span>{o.crop_name} → {o.delivery_location}</span>
                    <StatusBadge status={o.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No active trips.</Empty>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

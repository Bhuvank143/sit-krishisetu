import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Empty, PageTitle, Panel } from "@/components/app/bits";
import { FarmerTransportRequestCard, LoadCard } from "@/components/app/quote";
import {
  marketsQuery,
  ordersQuery,
  profilesQuery,
  transportRequestsQuery,
  vehiclesQuery,
} from "@/lib/data";

export const Route = createFileRoute("/_authenticated/transport/loads")({
  head: () => ({
    meta: [
      { title: "Available loads — KrishiSetu" },
      { name: "description", content: "Crop shipments and direct farmer bookings waiting for transport." },
      { property: "og:title", content: "Available loads — KrishiSetu" },
      { property: "og:description", content: "Crop shipments waiting for a transport quote or acceptance." },
    ],
  }),
  component: Loads,
});

function Loads() {
  const { me } = Route.useRouteContext();
  const { data: orders } = useSuspenseQuery(ordersQuery);
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const { data: transportRequests } = useSuspenseQuery(transportRequestsQuery);
  const { data: markets } = useSuspenseQuery(marketsQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);

  const myV = vehicles.filter((v) => v.transporter_id === me.userId);
  const loads = orders.filter((o) => o.status === "aggregating");
  const directRequests = transportRequests.filter(
    (r) => r.transporter_id === me.userId && r.status === "pending",
  );

  return (
    <>
      <PageTitle
        title="Available Loads"
        subtitle="Respond to direct farmer transport requests and quote on buyer-grouped shipments."
      />
      <Panel title="Direct Farmer Transport Requests">
        {directRequests.length ? (
          <div className="space-y-3">
            {directRequests.map((r) => (
              <FarmerTransportRequestCard
                key={r.id}
                request={r}
                farmerName={profiles[r.farmer_id]?.display_name || "Farmer"}
                market={markets.find((m) => m.id === r.market_id)}
                vehicle={vehicles.find((v) => v.id === r.vehicle_id)}
              />
            ))}
          </div>
        ) : (
          <Empty>No direct farmer transport requests right now.</Empty>
        )}
      </Panel>
      <Panel title="Buyer Purchase Order Loads">
        {loads.length ? (
          <div className="space-y-3">
            {loads.map((o) => (
              <LoadCard key={o.id} order={o} userId={me.userId} vehicles={myV} />
            ))}
          </div>
        ) : (
          <Empty>No buyer loads available right now.</Empty>
        )}
      </Panel>
    </>
  );
}

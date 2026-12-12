import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { CropThumb, Empty, PageTitle, Panel } from "@/components/app/bits";
import { cropsQuery, demandsQuery, inr, kg, profilesQuery } from "@/lib/data";
import { MarketFinder } from "@/components/app/MarketFinder";

export const Route = createFileRoute("/_authenticated/farmer/markets")({
  head: () => ({
    meta: [
      { title: "Markets — KrishiSetu" },
      { name: "description", content: "Explore nearby agricultural markets, compare returns, and book transport." },
      { property: "og:title", content: "Markets — KrishiSetu" },
      { property: "og:description", content: "Explore nearby agricultural markets and compare net returns." },
    ],
  }),
  component: Markets,
});

function Markets() {
  const { me } = Route.useRouteContext();
  const { data: demands } = useSuspenseQuery(demandsQuery);
  const { data: crops } = useSuspenseQuery(cropsQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const myNames = crops.filter((c) => c.farmer_id === me.userId && c.status === "listed").map((c) => c.name.toLowerCase());
  const open = demands.filter((d) => d.status === "open");
  const isMatch = (n: string) => myNames.some((m) => n.toLowerCase().includes(m) || m.includes(n.toLowerCase()));
  const sorted = [...open].sort((a, b) => Number(isMatch(b.crop_name)) - Number(isMatch(a.crop_name)));

  return (
    <>
      <PageTitle title="Markets" subtitle="Compare nearby markets, view net earnings, and book transport." />
      <MarketFinder
        userId={me.userId}
        farmLocation={me.profile?.location ?? ""}
        myCropNames={myNames}
        myCrops={crops.filter((c) => c.farmer_id === me.userId)}
      />
      <Panel title="Open Buyer Demand">
        {sorted.length === 0 ? (
          <Empty>No buyer has posted demand yet.</Empty>
        ) : (
          <ul className="divide-y">
            {sorted.map((d) => {
              const b = profiles[d.buyer_id];
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-4 py-3 text-sm">
                  <CropThumb name={d.crop_name} />
                  <div className="min-w-48 flex-1">
                    <div className="font-semibold">{d.crop_name} {isMatch(d.crop_name) && <span className="ml-2 rounded bg-tint-green px-1.5 text-xs font-semibold text-tint-green-fg">Matches your crop</span>}</div>
                    <div className="text-xs text-muted-foreground">{b?.business_name || b?.display_name || "Buyer"}</div>
                  </div>
                  <div className="flex items-center gap-1 text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{d.delivery_location}</div>
                  <div className="w-24">{kg(Number(d.quantity_kg))}</div>
                  <div className="w-28 font-bold">{inr(Number(d.target_price_per_kg))} / kg</div>
                  <div className="w-28 text-xs text-muted-foreground">{d.needed_by ? `By ${new Date(d.needed_by).toLocaleDateString("en-IN")}` : "Flexible date"}</div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}

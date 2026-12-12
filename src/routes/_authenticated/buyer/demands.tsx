import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CropThumb, Empty, PageTitle, Panel, StatusBadge } from "@/components/app/bits";
import { PostDemandDialog } from "@/components/app/forms";
import { Button } from "@/components/ui/button";
import { cropsQuery, demandsQuery, inr, kg } from "@/lib/data";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { updateDemoDemandStatus } from "@/lib/demo/store";

export const Route = createFileRoute("/_authenticated/buyer/demands")({
  head: () => ({
    meta: [
      { title: "Demand planner — KrishiSetu" },
      { name: "description", content: "Post what you need and see matching farmer supply." },
      { property: "og:title", content: "Demand planner — KrishiSetu" },
      { property: "og:description", content: "Post what you need and see matching farmer supply." },
    ],
  }),
  component: Demands,
});

function Demands() {
  const { me } = Route.useRouteContext();
  const qc = useQueryClient();
  const { data: demands } = useSuspenseQuery(demandsQuery);
  const { data: crops } = useSuspenseQuery(cropsQuery);
  const mine = demands.filter((d) => d.buyer_id === me.userId);

  async function close(id: string, status: string) {
    if (isLocalDemoEnabled()) {
      updateDemoDemandStatus(id, status);
      qc.invalidateQueries({ queryKey: ["demands"] });
      return;
    }
    const { error } = await supabase.from("demands").update({ status }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["demands"] });
  }

  return (
    <>
      <PageTitle
        title="Demand Planner"
        subtitle="Farmers see your open demand on their dashboard."
        action={<PostDemandDialog userId={me.userId} location={me.profile?.location ?? ""} trigger={<Button><Plus className="mr-1 h-4 w-4" />Post demand</Button>} />}
      />
      <Panel>
        {mine.length === 0 ? (
          <Empty>No demand posted yet.</Empty>
        ) : (
          <ul className="divide-y">
            {mine.map((d) => {
              const supply = crops.filter((c) => c.status === "listed" && c.name.toLowerCase().includes(d.crop_name.toLowerCase()));
              const avail = supply.reduce((s, c) => s + Number(c.quantity_kg), 0);
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-4 py-3 text-sm">
                  <CropThumb name={d.crop_name} />
                  <div className="min-w-40 flex-1">
                    <div className="font-semibold">{d.crop_name}</div>
                    <div className="text-xs text-muted-foreground">{kg(Number(d.quantity_kg))} at {inr(Number(d.target_price_per_kg))}/kg · {d.delivery_location}</div>
                  </div>
                  <div className="text-xs">
                    <b>{kg(avail)}</b> listed by {new Set(supply.map((c) => c.farmer_id)).size} farmer(s)
                  </div>
                  <StatusBadge status={d.status} />
                  {d.status === "open" && (
                    <Button asChild size="sm"><Link to="/buyer/browse" search={{ crop: d.crop_name }}>Find supply</Link></Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => close(d.id, d.status === "open" ? "closed" : "open")}>{d.status === "open" ? "Close" : "Reopen"}</Button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}

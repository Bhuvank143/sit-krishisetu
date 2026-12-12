import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Empty, PageTitle, Panel } from "@/components/app/bits";
import { VehicleDialog } from "@/components/app/forms";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { inr, kg, vehiclesQuery } from "@/lib/data";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { removeDemoVehicle, updateDemoVehicle } from "@/lib/demo/store";
import truck from "@/assets/transport-banner.jpg";

export const Route = createFileRoute("/_authenticated/transport/vehicles")({
  head: () => ({
    meta: [
      { title: "Vehicle details — KrishiSetu" },
      { name: "description", content: "Manage your vehicles, capacity and rates." },
      { property: "og:title", content: "Vehicle details — KrishiSetu" },
      { property: "og:description", content: "Manage your vehicles, capacity and rates." },
    ],
  }),
  component: Vehicles,
});

function Vehicles() {
  const { me } = Route.useRouteContext();
  const qc = useQueryClient();
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const mine = vehicles.filter((v) => v.transporter_id === me.userId);

  async function update(id: string, patch: { available?: boolean }) {
    if (isLocalDemoEnabled()) {
      updateDemoVehicle(id, patch);
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      return;
    }
    const { error } = await supabase.from("vehicles").update(patch).eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["vehicles"] });
  }
  async function remove(id: string) {
    if (isLocalDemoEnabled()) {
      removeDemoVehicle(id);
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      return;
    }
    const { error } = await supabase.from("vehicles").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["vehicles"] });
  }

  return (
    <>
      <PageTitle title="Vehicle Details" action={<VehicleDialog userId={me.userId} trigger={<Button><Plus className="mr-1 h-4 w-4" />Add vehicle</Button>} />} />
      {mine.length === 0 ? (
        <Panel><Empty>No vehicles yet.</Empty></Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((v) => (
            <Panel key={v.id}>
              <img src={truck} alt="" className="mb-3 h-28 w-full rounded-md object-cover" loading="lazy" />
              <div className="font-bold">{v.vehicle_type}</div>
              <div className="text-xs text-muted-foreground">{v.registration || "No registration added"}</div>
              <div className="mt-2 text-sm">Capacity: {kg(Number(v.capacity_kg))} · Rate: {inr(Number(v.rate_per_km))}/km</div>
              <div className="mt-3 flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm"><Switch checked={v.available} onCheckedChange={(c) => update(v.id, { available: c })} />Available</label>
                <Button size="sm" variant="ghost" onClick={() => remove(v.id)}>Remove</Button>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}

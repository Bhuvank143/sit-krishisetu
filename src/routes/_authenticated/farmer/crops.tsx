import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Camera, MapPin, Plus, Video } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CropThumb, Empty, PageTitle, Panel, StatusBadge } from "@/components/app/bits";
import { AddCropDialog } from "@/components/app/forms";
import { ManageEvidenceDialog } from "@/components/app/ManageEvidence";
import { TopMarketsPanel } from "@/components/app/TopMarketsPanel";
import { Button } from "@/components/ui/button";
import {
  cropsQuery,
  demandsQuery,
  inr,
  kg,
  marketPricesQuery,
  marketsQuery,
  vehiclesQuery,
} from "@/lib/data";
import { evidenceQuery, evidenceStatusLabel, groupEvidence } from "@/lib/evidence";
import { approxCoordsForPlace } from "@/lib/geo";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { updateDemoCropStatus } from "@/lib/demo/store";
import type { PublishedCropSummary } from "@/lib/voice-announcement";

export const Route = createFileRoute("/_authenticated/farmer/crops")({
  validateSearch: (s: Record<string, unknown>): { add?: boolean | undefined } => ({ add: s["add"] === true || s["add"] === "true" ? true : undefined }),
  loader: ({ context }) => context.queryClient.ensureQueryData(evidenceQuery),
  head: () => ({
    meta: [
      { title: "My crops — KrishiSetu" },
      { name: "description", content: "List and manage your crop listings with photo and video evidence." },
      { property: "og:title", content: "My crops — KrishiSetu" },
      { property: "og:description", content: "List and manage your crop listings." },
    ],
  }),
  component: MyCrops,
});

function MyCrops() {
  const { me } = Route.useRouteContext();
  const { add } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: crops } = useSuspenseQuery(cropsQuery);
  const { data: evRows } = useSuspenseQuery(evidenceQuery);
  const ev = groupEvidence(evRows);
  const mine = crops.filter((c) => c.farmer_id === me.userId);
  const [manage, setManage] = useState<string | null>(null);
  const managed = mine.find((c) => c.id === manage);
  const [publishedCrop, setPublishedCrop] = useState<PublishedCropSummary | null>(null);

  const { data: markets = [], isLoading: marketsLoading } = useQuery({
    ...marketsQuery,
    enabled: Boolean(publishedCrop),
  });
  const { data: prices = [], isLoading: pricesLoading } = useQuery({
    ...marketPricesQuery,
    enabled: Boolean(publishedCrop),
  });
  const { data: demands = [], isLoading: demandsLoading } = useQuery({
    ...demandsQuery,
    enabled: Boolean(publishedCrop),
  });
  const { data: vehicles = [], isLoading: vehiclesLoading } = useQuery({
    ...vehiclesQuery,
    enabled: Boolean(publishedCrop),
  });
  const recommendationsLoading =
    Boolean(publishedCrop) && (marketsLoading || pricesLoading || demandsLoading || vehiclesLoading);

  const publishedOrigin = publishedCrop
    ? publishedCrop.lat != null && publishedCrop.lng != null
      ? { lat: publishedCrop.lat, lng: publishedCrop.lng }
      : approxCoordsForPlace([publishedCrop.location, publishedCrop.district].filter(Boolean).join(", "))
    : null;

  async function setStatus(id: string, status: string) {
    if (isLocalDemoEnabled()) {
      updateDemoCropStatus(id, status);
      qc.invalidateQueries({ queryKey: ["crops"] });
      return;
    }
    const { error } = await supabase.from("crops").update({ status }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["crops"] });
  }

  return (
    <>
      <PageTitle
        title="My Crops"
        subtitle="Buyers can see every crop you list here, on a list and on the map."
        action={
          <AddCropDialog
            userId={me.userId}
            location={me.profile?.location ?? ""}
            defaultOpen={add}
            onPublished={(published) => setPublishedCrop(published)}
            trigger={<Button><Plus className="mr-1 h-4 w-4" />Add crop</Button>}
          />
        }
      />
      {publishedCrop && (
        <TopMarketsPanel
          userId={me.userId}
          farmLocation={me.profile?.location ?? ""}
          myCrops={mine}
          markets={markets}
          prices={prices}
          demands={demands}
          vehicles={vehicles}
          activeCropName={publishedCrop.name}
          activeQuantityKg={publishedCrop.quantity_kg}
          origin={publishedOrigin}
          originLabel={[publishedCrop.location, publishedCrop.district].filter(Boolean).join(", ") || me.profile?.location || ""}
          roadDistancesKm={{}}
          selectedMarketId={null}
          autoAnnounceEvent={publishedCrop}
          recommendationsLoading={recommendationsLoading}
          onActiveCropChange={(nextName, nextQty, nextId) => {
            setPublishedCrop((prev) =>
              prev
                ? {
                    ...prev,
                    id: nextId ?? prev.id,
                    name: nextName,
                    quantity_kg: nextQty,
                  }
                : null,
            );
          }}
          onInspectMarket={() => void navigate({ to: "/farmer/markets" })}
          onSelectForTransport={() => void navigate({ to: "/farmer/markets" })}
        />
      )}
      <Panel>
        {mine.length === 0 ? (
          <Empty>You haven't listed any crops yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-2">Crop</th><th>Quantity</th><th>Price</th><th>Quality</th><th>Location</th><th>Available</th><th>Evidence</th><th>Status</th><th /></tr>
              </thead>
              <tbody className="divide-y">
                {mine.map((c) => {
                  const e = ev[c.id] ?? {};
                  return (
                    <tr key={c.id}>
                      <td className="py-3"><div className="flex items-center gap-3"><CropThumb name={c.name} className="h-9 w-9" /><span className="font-semibold">{c.name}</span></div></td>
                      <td>{kg(Number(c.quantity_kg))}</td>
                      <td>
                        <div className="font-semibold">{inr(Number(c.price_per_kg))} / kg</div>
                        {c.reference_price_per_kg != null && (
                          <div className="text-[11px] text-muted-foreground">
                            Ref modal: {inr(Number(c.reference_price_per_kg))} · Max: {inr(Number(c.reference_max_price_per_kg ?? Number(c.reference_price_per_kg) + 2))}
                          </div>
                        )}
                      </td>
                      <td>{c.quality}</td>
                      <td>
                        <div>{[c.location, c.district].filter(Boolean).join(", ")}</div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{c.lat != null ? "On buyer map" : "Not on map"}</div>
                      </td>
                      <td>{new Date(c.available_from).toLocaleDateString("en-IN")}</td>
                      <td>
                        <button type="button" onClick={() => setManage(c.id)} className="space-y-0.5 text-left text-xs hover:underline">
                          <div className="flex items-center gap-1"><Camera className="h-3 w-3" />{e.photo ? "Photo added" : "No photo"}</div>
                          <div className="flex items-center gap-1"><Video className="h-3 w-3" />{evidenceStatusLabel(e.video)}</div>
                        </button>
                      </td>
                      <td><StatusBadge status={c.status} /></td>
                      <td className="whitespace-nowrap text-right">
                        <Button size="sm" variant="ghost" onClick={() => setManage(c.id)}>Evidence</Button>
                        {c.status === "listed" ? (
                          <Button size="sm" variant="ghost" onClick={() => setStatus(c.id, "withdrawn")}>Withdraw</Button>
                        ) : c.status === "withdrawn" ? (
                          <Button size="sm" variant="ghost" onClick={() => setStatus(c.id, "listed")}>Relist</Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {managed && (
        <ManageEvidenceDialog
          userId={me.userId}
          cropId={managed.id}
          cropName={managed.name}
          photo={ev[managed.id]?.photo}
          video={ev[managed.id]?.video}
          open={!!managed}
          onOpenChange={(o) => !o && setManage(null)}
        />
      )}
    </>
  );
}

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { roleLabel } from "@/lib/session";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { updateDemoProfile } from "@/lib/demo/store";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Profile — KrishiSetu" },
      { name: "description", content: "Update your KrishiSetu profile." },
      { property: "og:title", content: "Profile — KrishiSetu" },
      { property: "og:description", content: "Update your KrishiSetu profile." },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { me } = Route.useRouteContext();
  const qc = useQueryClient();
  const [f, setF] = useState({
    display_name: me.profile?.display_name ?? "",
    business_name: me.profile?.business_name ?? "",
    location: me.profile?.location ?? "",
    phone: me.profile?.phone ?? "",
  });
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (isLocalDemoEnabled()) {
      updateDemoProfile(me.userId, {
        display_name: f.display_name,
        business_name: f.business_name || null,
        location: f.location || null,
        phone: f.phone || null,
      });
      setBusy(false);
      toast.success("Profile saved");
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["profiles"] });
      return;
    }
    const { error } = await supabase.from("profiles").update(f).eq("id", me.userId);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Profile saved");
    qc.invalidateQueries({ queryKey: ["me"] });
    qc.invalidateQueries({ queryKey: ["profiles"] });
  }

  return (
    <>
      <PageTitle title="Profile" subtitle={`${roleLabel[me.role!]} · ${me.email}`} />
      <Panel className="max-w-2xl">
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["display_name", "Your name"],
              ["business_name", "Business / farm name"],
              ["location", "Town / district"],
              ["phone", "Phone"],
            ] as const
          ).map(([k, label]) => (
            <div key={k} className="space-y-1.5">
              <Label>{label}</Label>
              <Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required={k === "display_name"} />
            </div>
          ))}
          <Button type="submit" className="sm:col-span-2 sm:w-fit" disabled={busy}>Save changes</Button>
        </form>
      </Panel>
    </>
  );
}

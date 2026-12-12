import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { CropThumb, Empty, PageTitle, Panel } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cropsQuery } from "@/lib/data";
import { getUtilizationPlan } from "@/lib/advisor.functions";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { demoGetUtilizationPlan } from "@/lib/demo/fallbacks";

export const Route = createFileRoute("/_authenticated/farmer/advisor")({
  validateSearch: (s: Record<string, unknown>): { crop?: string | undefined } => ({ crop: typeof s["crop"] === "string" ? s["crop"] : undefined }),
  head: () => ({
    meta: [
      { title: "AI crop advisor — KrishiSetu" },
      { name: "description", content: "Zero-waste ideas for every part of your crop." },
      { property: "og:title", content: "AI crop advisor — KrishiSetu" },
      { property: "og:description", content: "Zero-waste ideas for every part of your crop." },
    ],
  }),
  component: Advisor,
});

function Advisor() {
  const { me } = Route.useRouteContext();
  const search = Route.useSearch();
  const { data: crops } = useSuspenseQuery(cropsQuery);
  const mine = Array.from(new Set(crops.filter((c) => c.farmer_id === me.userId).map((c) => c.name)));
  const [crop, setCrop] = useState(search.crop ?? mine[0] ?? "");
  const fn = useServerFn(getUtilizationPlan);
  const plan = useMutation({
    mutationFn: (c: string) =>
      isLocalDemoEnabled()
        ? Promise.resolve(demoGetUtilizationPlan(c, me.profile?.location ?? ""))
        : fn({ data: { crop: c, location: me.profile?.location ?? "" } }),
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <>
      <PageTitle title="AI Crop Advisor" subtitle="Ideas to earn from parts of the crop that usually go to waste. Suggestions only — check local demand before acting." />
      <Panel>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (crop.trim()) plan.mutate(crop.trim());
          }}
        >
          <Input className="max-w-xs" value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="Crop name, e.g. Banana" />
          <Button type="submit" disabled={plan.isPending}>
            {plan.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}Get plan
          </Button>
          {mine.map((m) => (
            <Button key={m} type="button" variant="outline" size="sm" className="self-center" onClick={() => { setCrop(m); plan.mutate(m); }}>{m}</Button>
          ))}
        </form>
      </Panel>
      {plan.data ? (
        <Panel title={`Utilization plan — ${plan.variables}`}>
          <p className="-mt-2 mb-4 text-sm text-muted-foreground">{plan.data.summary}</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {plan.data.parts.map((p) => (
              <div key={p.part} className="rounded-lg border bg-card p-4">
                <div className="flex items-center gap-3">
                  <CropThumb name={plan.variables ?? ""} className="h-9 w-9" />
                  <div className="font-bold">{p.part}</div>
                </div>
                <div className="mt-3 text-xs font-semibold text-muted-foreground">Uses</div>
                <ul className="mt-1 list-disc pl-5 text-sm">{p.uses.map((u) => <li key={u}>{u}</li>)}</ul>
                <div className="mt-3 text-xs font-semibold text-muted-foreground">Potential buyers</div>
                <div className="mt-1 flex flex-wrap gap-1">{p.buyers.map((b) => <span key={b} className="rounded bg-tint-green px-2 py-0.5 text-xs text-tint-green-fg">{b}</span>)}</div>
              </div>
            ))}
          </div>
          {plan.data.caution && <p className="mt-4 rounded-lg bg-tint-amber p-3 text-xs text-tint-amber-fg">{plan.data.caution}</p>}
        </Panel>
      ) : (
        !plan.isPending && <Panel><Empty>Choose a crop to see how leaves, stems, peels and other parts can be sold or reused.</Empty></Panel>
      )}
    </>
  );
}

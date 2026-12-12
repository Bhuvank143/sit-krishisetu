import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PhotoInput, VideoInput, type PhotoValue, type VideoValue } from "@/components/app/EvidenceInputs";
import { evidenceStatusLabel, extFor, removeEvidenceFiles, uploadEvidence, useSignedUrl, type Evidence } from "@/lib/evidence";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { addDemoCropEvidence, removeDemoCropEvidence, removeDemoEvidenceFiles } from "@/lib/demo/store";

type Props = {
  userId: string;
  cropId: string;
  cropName: string;
  photo: Evidence | undefined;
  video: Evidence | undefined;
  open: boolean;
  onOpenChange: (o: boolean) => void;
};

/** Farmer-side: add, replace or remove photo/video evidence on one of their own listings. */
export function ManageEvidenceDialog({ userId, cropId, cropName, photo, video, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Evidence for {cropName}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Slot kind="photo" userId={userId} cropId={cropId} current={photo} />
          <Slot kind="video" userId={userId} cropId={cropId} current={video} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Slot({ kind, userId, cropId, current }: { kind: "photo" | "video"; userId: string; cropId: string; current: Evidence | undefined }) {
  const qc = useQueryClient();
  const signed = useSignedUrl(current?.storage_path);
  const [photo, setPhoto] = useState<PhotoValue | null>(null);
  const [video, setVideo] = useState<VideoValue | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: ["crop_evidence"] });

  async function remove() {
    if (!current) return;
    setBusy(true);
    setErr(null);
    if (isLocalDemoEnabled()) {
      const path = removeDemoCropEvidence(current.id);
      if (path) removeDemoEvidenceFiles([path]);
      toast.success(`${kind === "video" ? "Video" : "Photo"} removed`);
      setBusy(false);
      refresh();
      return;
    }
    const { data: path, error } = await supabase.rpc("remove_crop_evidence", { _evidence_id: current.id });
    if (error) { setErr(error.message); setBusy(false); return; }
    const { error: rmErr } = await supabase.storage.from("crop-evidence").remove([path as string]);
    if (rmErr) toast.warning("Evidence removed from the listing, but the stored file could not be deleted yet.");
    else toast.success(`${kind === "video" ? "Video" : "Photo"} removed`);
    setBusy(false);
    refresh();
  }

  async function save() {
    const v = kind === "photo" ? photo : video;
    if (!v) return;
    setBusy(true);
    setErr(null);
    try {
      let path = uploadedPath;
      if (!path) {
        path = `${userId}/${cropId}/${kind}-${Date.now()}.${extFor(v.mime)}`;
        setPct(0);
        await uploadEvidence(path, v.blob, v.mime, setPct);
        setUploadedPath(path);
      }
      if (isLocalDemoEnabled()) {
        addDemoCropEvidence({
          cropId,
          kind,
          path,
          duration: kind === "video" && video ? Math.round(video.duration * 10) / 10 : null,
        });
      } else {
        const { error } = await supabase.rpc("add_crop_evidence", {
          _crop_id: cropId,
          _kind: kind,
          _path: path,
          _duration: (kind === "video" && video ? Math.round(video.duration * 10) / 10 : null) as unknown as number,
        });
        if (error) throw new Error(error.message);
      }
      toast.success(`${kind === "video" ? "Video" : "Photo"} uploaded`);
      setPhoto(null); setVideo(null); setUploadedPath(null); setPct(null);
      refresh();
    } catch (e) {
      setErr(`${e instanceof Error ? e.message : "Upload failed"}. Press Upload again to retry.`);
      setPct(null);
    } finally {
      setBusy(false);
    }
  }

  function changeValue<T>(set: (v: T | null) => void) {
    return (v: T | null) => {
      if (uploadedPath) { void removeEvidenceFiles([uploadedPath]); setUploadedPath(null); }
      set(v);
    };
  }

  if (current) {
    return (
      <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
        <div className="font-semibold capitalize">{kind}</div>
        {signed.url ? (
          kind === "video"
            ? <video src={signed.url} controls playsInline preload="metadata" className="aspect-video w-full rounded-md bg-chrome" />
            : <img src={signed.url} alt="Uploaded crop" className="aspect-video w-full rounded-md object-cover" />
        ) : signed.loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <p className="text-destructive">{signed.error}</p>}
        <div className="text-xs text-muted-foreground">{kind === "video" ? `${evidenceStatusLabel(current)} · ${Math.round(Number(current.duration_seconds))}s` : "Visible to buyers"}</div>
        <Button size="sm" variant="outline" disabled={busy} onClick={remove}>Remove {kind}</Button>
        {err && <p className="text-xs text-destructive">{err}</p>}
      </div>
    );
  }

  const has = kind === "photo" ? !!photo : !!video;
  return (
    <div className="space-y-2">
      {kind === "photo" ? <PhotoInput value={photo} onChange={changeValue(setPhoto)} /> : <VideoInput value={video} onChange={changeValue(setVideo)} />}
      {pct != null && <Progress value={pct} />}
      {has && <Button size="sm" className="w-full" disabled={busy} onClick={save}>{busy ? "Uploading…" : `Upload ${kind}`}</Button>}
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}

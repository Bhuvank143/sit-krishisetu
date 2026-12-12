import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CircleStop, ImagePlus, RefreshCw, SwitchCamera, Trash2, Upload, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LIMITS, mb, readVideoDuration } from "@/lib/evidence";

export type VideoValue = { blob: Blob; mime: string; size: number; duration: number; source: "recorded" | "file" };
export type PhotoValue = { blob: Blob; mime: string; size: number };

const RECORDER_TYPES = [
  "video/mp4;codecs=avc1",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

function pickRecorderType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of RECORDER_TYPES) if (MediaRecorder.isTypeSupported(t)) return t;
  return "";
}

function canRecord() {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== "undefined"
  );
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function PhotoInput({ value, onChange }: { value: PhotoValue | null; onChange: (v: PhotoValue | null) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!value) return setPreview(null);
    const u = URL.createObjectURL(value.blob);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [value]);

  function pick(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!(LIMITS.photoTypes as readonly string[]).includes(file.type))
      return setError("Use a JPG, PNG or WebP image.");
    if (file.size > LIMITS.photoMaxBytes)
      return setError(`Image is ${mb(file.size)} — the limit is ${mb(LIMITS.photoMaxBytes)}.`);
    onChange({ blob: file, mime: file.type, size: file.size });
  }

  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold"><ImagePlus className="h-4 w-4" />Crop photo</div>
      {preview ? (
        <div className="flex items-center gap-3">
          <img src={preview} alt="Selected crop" className="h-20 w-20 rounded-md border object-cover" />
          <div className="space-y-1 text-xs text-muted-foreground">
            <div>{mb(value!.size)}</div>
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}><Trash2 className="mr-1 h-3.5 w-3.5" />Remove</Button>
          </div>
        </div>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
          <Upload className="mr-1 h-4 w-4" />Upload photo
        </Button>
      )}
      <input ref={inputRef} type="file" accept={LIMITS.photoTypes.join(",")} className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

type Mode = "idle" | "camera" | "recording" | "done";

export function VideoInput({ value, onChange }: { value: VideoValue | null; onChange: (v: VideoValue | null) => void }) {
  const [mode, setMode] = useState<Mode>(value ? "done" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [multiCam, setMultiCam] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const liveRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setSupported(canRecord()), []);

  useEffect(() => {
    if (!value) return setPreview(null);
    const u = URL.createObjectURL(value.blob);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [value]);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (liveRef.current) liveRef.current.srcObject = null;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  // Always release the camera when this component goes away.
  useEffect(() => () => {
    if (recRef.current && recRef.current.state !== "inactive") {
      recRef.current.onstop = null;
      recRef.current.stop();
    }
    stopTracks();
  }, [stopTracks]);

  async function openCamera(nextFacing = facing) {
    setError(null);
    stopTracks();
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
      } catch (e) {
        if ((e as DOMException).name === "NotAllowedError") throw e;
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: nextFacing } }, audio: false });
      }
      streamRef.current = stream;
      const devices = await navigator.mediaDevices.enumerateDevices();
      setMultiCam(devices.filter((d) => d.kind === "videoinput").length > 1);
      setMode("camera");
      requestAnimationFrame(() => {
        if (liveRef.current) {
          liveRef.current.srcObject = stream;
          void liveRef.current.play().catch(() => undefined);
        }
      });
    } catch (e) {
      const name = (e as DOMException).name;
      setError(
        name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in your browser settings, or upload a video instead."
          : name === "NotFoundError"
            ? "No camera was found on this device. Upload a video instead."
            : "Could not open the camera. Upload a video instead.",
      );
      setMode("idle");
    }
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream) return;
    const type = pickRecorderType();
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 2_500_000 });
    } catch {
      setError("This browser can't record video. Upload a video instead.");
      return;
    }
    chunksRef.current = [];
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    rec.onstop = () => {
      const duration = (performance.now() - startRef.current) / 1000;
      const mime = (rec.mimeType || type || "video/webm").split(";")[0] ?? "video/webm";
      const blob = new Blob(chunksRef.current, { type: mime });
      stopTracks();
      if (duration < LIMITS.videoMinSec) {
        setError(`Recording was ${Math.round(duration)}s — record at least ${LIMITS.videoMinSec} seconds.`);
        setMode("idle");
        return;
      }
      if (blob.size > LIMITS.videoMaxBytes) {
        setError(`Recording is ${mb(blob.size)} — the limit is ${mb(LIMITS.videoMaxBytes)}. Please retake.`);
        setMode("idle");
        return;
      }
      onChange({ blob, mime, size: blob.size, duration: Math.min(duration, LIMITS.videoMaxSec), source: "recorded" });
      setMode("done");
    };
    recRef.current = rec;
    startRef.current = performance.now();
    setElapsed(0);
    rec.start(1000);
    setMode("recording");
    timerRef.current = window.setInterval(() => {
      const s = (performance.now() - startRef.current) / 1000;
      setElapsed(s);
      if (s >= LIMITS.videoMaxSec && rec.state === "recording") rec.stop();
    }, 250);
  }

  function stopRecording() {
    if (recRef.current?.state === "recording") recRef.current.stop();
  }

  function cancelCamera() {
    if (recRef.current && recRef.current.state !== "inactive") {
      recRef.current.onstop = null;
      recRef.current.stop();
    }
    stopTracks();
    setMode(value ? "done" : "idle");
  }

  async function pickFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!(LIMITS.videoTypes as readonly string[]).includes(file.type))
      return setError("Unsupported video format. Use MP4, WebM or MOV.");
    if (file.size > LIMITS.videoMaxBytes)
      return setError(`Video is ${mb(file.size)} — the limit is ${mb(LIMITS.videoMaxBytes)}.`);
    try {
      const d = await readVideoDuration(file);
      if (d < LIMITS.videoMinSec || d > LIMITS.videoMaxSec + 0.5)
        return setError(`Video is ${Math.round(d)}s long — it must be between ${LIMITS.videoMinSec} and ${LIMITS.videoMaxSec} seconds.`);
      onChange({ blob: file, mime: file.type, size: file.size, duration: d, source: "file" });
      setMode("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this video.");
    }
  }

  function remove() {
    onChange(null);
    setMode("idle");
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/40 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold"><Video className="h-4 w-4" />Crop video ({LIMITS.videoMinSec}–{LIMITS.videoMaxSec} seconds)</div>

      {(mode === "idle" || mode === "camera") && (
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
          <li>Record the actual crop you are listing</li>
          <li>Show the overall harvest, then move closer</li>
          <li>Show the crop from multiple angles</li>
          <li>Show any visible quality issues or damage honestly</li>
          <li>Keep the camera steady and in good light</li>
        </ul>
      )}

      {(mode === "camera" || mode === "recording") && (
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-md bg-chrome">
            <video ref={liveRef} muted playsInline className="aspect-video w-full object-cover" />
            {mode === "recording" && (
              <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded bg-destructive px-2 py-0.5 text-xs font-bold text-destructive-foreground">
                <span className="h-2 w-2 animate-pulse rounded-full bg-destructive-foreground" />
                REC {fmt(elapsed)} / {fmt(LIMITS.videoMaxSec)}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {mode === "camera" ? (
              <Button type="button" size="sm" onClick={startRecording}><Camera className="mr-1 h-4 w-4" />Start recording</Button>
            ) : (
              <Button type="button" size="sm" variant="destructive" onClick={stopRecording} disabled={elapsed < LIMITS.videoMinSec}>
                <CircleStop className="mr-1 h-4 w-4" />
                {elapsed < LIMITS.videoMinSec ? `Stop available in ${Math.ceil(LIMITS.videoMinSec - elapsed)}s` : "Stop recording"}
              </Button>
            )}
            {mode === "camera" && multiCam && (
              <Button type="button" size="sm" variant="outline" onClick={() => { const n = facing === "environment" ? "user" : "environment"; setFacing(n); void openCamera(n); }}>
                <SwitchCamera className="mr-1 h-4 w-4" />Switch camera
              </Button>
            )}
            <Button type="button" size="sm" variant="ghost" onClick={cancelCamera}>Cancel</Button>
          </div>
        </div>
      )}

      {mode === "done" && value && preview && (
        <div className="space-y-2">
          <video src={preview} controls playsInline className="aspect-video w-full rounded-md bg-chrome" />
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{Math.round(value.duration)}s · {mb(value.size)} · {value.source === "recorded" ? "Recorded now" : "From file"}</span>
            {supported && (
              <Button type="button" size="sm" variant="outline" onClick={() => { onChange(null); void openCamera(); }}>
                <RefreshCw className="mr-1 h-3.5 w-3.5" />Retake
              </Button>
            )}
            <Button type="button" size="sm" variant="ghost" onClick={remove}><Trash2 className="mr-1 h-3.5 w-3.5" />Remove</Button>
          </div>
        </div>
      )}

      {mode === "idle" && (
        <div className="flex flex-wrap gap-2">
          {supported && (
            <Button type="button" size="sm" onClick={() => void openCamera()}><Camera className="mr-1 h-4 w-4" />Record video</Button>
          )}
          <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()}><Upload className="mr-1 h-4 w-4" />Upload video</Button>
        </div>
      )}
      {!supported && mode === "idle" && (
        <p className="text-xs text-muted-foreground">Recording isn't available in this browser — you can upload an existing video.</p>
      )}
      <input ref={fileRef} type="file" accept={LIMITS.videoTypes.join(",")} className="hidden" onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = ""; }} />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

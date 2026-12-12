import { useEffect, useState } from "react";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import {
  getDemoEvidenceUrl,
  getDemoState,
  removeDemoEvidenceFiles,
  storeDemoEvidenceBlob,
} from "@/lib/demo/store";

export type Evidence = Tables<"crop_evidence">;

export const EVIDENCE_BUCKET = "crop-evidence";

/** Configurable evidence limits. The storage bucket also enforces a 50 MB cap. */
export const LIMITS = {
  videoMinSec: 15,
  videoMaxSec: 60,
  videoMaxBytes: 50 * 1024 * 1024,
  photoMaxBytes: 8 * 1024 * 1024,
  videoTypes: ["video/mp4", "video/webm", "video/quicktime"],
  photoTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;

export const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;

export function extFor(mime: string): string {
  const m = mime.split(";")[0];
  return (
    {
      "video/mp4": "mp4",
      "video/webm": "webm",
      "video/quicktime": "mov",
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    } as Record<string, string>
  )[m ?? ""] ?? "bin";
}

export const evidenceQuery = queryOptions({
  queryKey: ["crop_evidence"],
  queryFn: async () => {
    if (isLocalDemoEnabled()) return [...getDemoState().evidence];
    const { data, error } = await supabase.from("crop_evidence").select("*");
    if (error) throw new Error(error.message);
    return data;
  },
});

export function groupEvidence(rows: Evidence[]) {
  const m: Record<string, { photo?: Evidence; video?: Evidence }> = {};
  for (const r of rows) {
    const g = (m[r.crop_id] ??= {});
    if (r.kind === "photo") g.photo = r;
    else if (r.kind === "video") g.video = r;
  }
  return m;
}

/** Plain-language evidence status. Uploading a video never makes a listing "verified". */
export function evidenceStatusLabel(v: Evidence | undefined): string {
  if (!v) return "No video";
  if (v.status === "verified") return "Verified";
  if (v.status === "verification_pending") return "Verification pending";
  return "Video uploaded · not verified";
}

/**
 * Upload a file to the private evidence bucket with real progress events.
 * Uses the signed-in user's own session; storage rules restrict writes to their folder.
 */
export async function uploadEvidence(
  path: string,
  file: Blob,
  contentType: string,
  onProgress: (pct: number) => void,
): Promise<void> {
  if (isLocalDemoEnabled()) {
    storeDemoEvidenceBlob(path, file);
    onProgress(100);
    return;
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session expired. Please sign in again.");
  const base = import.meta.env["VITE_SUPABASE_URL"] as string;
  const apikey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
  const url = `${base}/storage/v1/object/${EVIDENCE_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", apikey);
    xhr.setRequestHeader("Content-Type", contentType.split(";")[0] ?? contentType);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
        return;
      }
      let msg = `Upload failed (${xhr.status})`;
      try {
        const body = JSON.parse(xhr.responseText) as { message?: string; error?: string };
        msg = body.message || body.error || msg;
      } catch {
        /* keep generic message */
      }
      if (xhr.status === 413 || /exceed|too large/i.test(msg)) msg = "File is too large for upload.";
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("Network error during upload. Check your connection and retry."));
    xhr.send(file);
  });
}

export async function removeEvidenceFiles(paths: string[]) {
  if (!paths.length) return;
  if (isLocalDemoEnabled()) {
    removeDemoEvidenceFiles(paths);
    return;
  }
  await supabase.storage.from(EVIDENCE_BUCKET).remove(paths);
}

/** Short-lived signed URL for a private evidence file. */
export function useSignedUrl(path: string | null | undefined) {
  const [state, setState] = useState<{ url: string | null; error: string | null; loading: boolean }>({
    url: null,
    error: null,
    loading: !!path,
  });
  useEffect(() => {
    let alive = true;
    if (!path) {
      setState({ url: null, error: null, loading: false });
      return;
    }
    if (isLocalDemoEnabled()) {
      const url = getDemoEvidenceUrl(path);
      setState({
        url,
        error: url ? null : "Preview unavailable in demo mode",
        loading: false,
      });
      return;
    }
    setState({ url: null, error: null, loading: true });
    supabase.storage
      .from(EVIDENCE_BUCKET)
      .createSignedUrl(path, 60 * 60)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error || !data) setState({ url: null, error: error?.message ?? "Could not load file", loading: false });
        else setState({ url: data.signedUrl, error: null, loading: false });
      });
    return () => {
      alive = false;
    };
  }, [path]);
  return state;
}

/** Read a local video file's duration in seconds. */
export function readVideoDuration(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    const done = (fn: () => void) => {
      URL.revokeObjectURL(url);
      fn();
    };
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration)) return done(() => resolve(v.duration));
      // Some recorded WebM files report Infinity until seeked.
      v.currentTime = 1e7;
      v.ontimeupdate = () => {
        v.ontimeupdate = null;
        done(() => (Number.isFinite(v.duration) ? resolve(v.duration) : reject(new Error("Unknown duration"))));
      };
    };
    v.onerror = () => done(() => reject(new Error("This video format can't be read by your browser.")));
    v.src = url;
  });
}

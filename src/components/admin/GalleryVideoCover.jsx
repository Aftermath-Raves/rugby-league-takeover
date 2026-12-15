import React, { useEffect, useRef, useState } from "react";
import { Film, Loader2, Upload, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { captureVideoFrame } from "./galleryVideoFrame";

function youtubeImage(item) {
  if (item.media_type !== "youtube") return "";
  const id = item.embed_url?.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/)?.[1];
  return id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : "";
}

export function useVideoCover(initialUrl = "") {
  const [url, setUrl] = useState(initialUrl);
  const [generated, setGenerated] = useState(false);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const current = useRef(null);

  useEffect(() => () => current.current?.abort(), []);

  function cancel() {
    current.current?.abort();
    setPending("");
    setError("");
  }

  function clear() {
    cancel();
    setUrl("");
    setGenerated(false);
  }

  async function upload(file, automatic = false) {
    if (!file || (automatic && url && !generated)) return;
    if (automatic) clear();
    else cancel();
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    try {
      if (automatic) {
        setPending("Capturing a frame…");
        const blob = await captureVideoFrame(file, signal);
        if (signal.aborted) return;
        file = new File([blob], "video-cover.jpg", { type: "image/jpeg" });
      } else if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
        setError("Choose a JPG, PNG or WebP image.");
        return;
      }
      setPending("Uploading cover…");
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      // Storage uploads can finish after a manual choice, removal or source change.
      if (signal.aborted) return;
      if (!file_url) throw new Error("No cover URL");
      setUrl(file_url);
      setGenerated(automatic);
    } catch {
      if (!signal.aborted) {
        setError(automatic
          ? "No frame available. Choose an image or add the video without a cover."
          : "Cover upload failed. Try another image.");
      }
    } finally {
      if (!signal.aborted) setPending("");
    }
  }

  return { url, generated, pending, error, upload, clear, cancel };
}

export function CoverImage({ item, url, compact = false }) {
  const src = url || youtubeImage(item);
  const [failed, setFailed] = useState("");
  if (src && failed !== src) {
    return <img src={src} onError={() => setFailed(src)} alt="Video cover" className="h-full w-full object-cover" />;
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 bg-muted/20 text-muted-foreground">
      <Film aria-hidden="true" className="h-4 w-4" />
      <span className={compact ? "text-[10px]" : "text-xs"}>{src ? "Unavailable" : "No cover"}</span>
    </div>
  );
}

export function VideoCoverField({ item, cover, disabled }) {
  const input = useRef(null);
  const hint = cover.url
    ? (cover.generated ? "Captured from this video." : "Custom cover selected.")
    : (youtubeImage(item) ? "Using the YouTube preview." : "Choose a still image to show before playback on phones.");

  return (
    <div className="grid min-w-0 grid-cols-1 items-center gap-3 border-l-2 border-primary/60 bg-muted/10 p-3 sm:grid-cols-[144px_1fr]">
      <div className="aspect-video w-full max-w-48 overflow-hidden border border-border">
        <CoverImage item={item} url={cover.url} />
      </div>
      <div className="min-w-0 space-y-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Video cover</p>
        <p role="status" className={`flex items-center gap-1.5 text-xs ${cover.error ? "text-amber-400" : "text-muted-foreground"}`}>
          {cover.pending && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />}
          {cover.pending || cover.error || hint}
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="file"
            ref={input}
            className="hidden"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Cover image"
            disabled={disabled}
            onChange={(event) => {
              cover.upload(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <Button type="button" size="mobile" variant="outline" disabled={disabled} onClick={() => input.current?.click()}>
            <Upload aria-hidden="true" /> {cover.url ? "Replace cover" : "Choose cover"}
          </Button>
          {(cover.pending || cover.url) && (
            <Button type="button" size="mobile" variant="ghost" disabled={disabled} onClick={cover.pending ? cover.cancel : cover.clear}>
              <X aria-hidden="true" /> {cover.pending ? "Cancel" : "Remove cover"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EditVideoCover({ item, onSave, saving }) {
  const original = item.thumbnail_url || "";
  const cover = useVideoCover(original);
  return (
    <div className="grid grid-cols-1 gap-2">
      <VideoCoverField item={item} cover={cover} disabled={saving} />
      {cover.url !== original && (
        <Button type="button" size="mobile" className="justify-self-end" disabled={saving || !!cover.pending} onClick={() => onSave(cover.url)}>
          Save cover
        </Button>
      )}
    </div>
  );
}

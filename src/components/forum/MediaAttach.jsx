import React, { useEffect, useId, useRef, useState } from "react";
import { Film, ImagePlus, Link2, LoaderCircle, Paperclip, Pencil, X } from "lucide-react";
import { appParams } from "@/lib/app-params";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { selectionChanged } from "@/lib/native/haptics";
import { useNativeCamera } from "@/hooks/useNativeCamera";

// Compact media attach control for forum composers: paste an image/GIF/video URL
// or upload a file. Calls onChange(url).
export default function MediaAttach({ value, onChange, onUploadingChange, composer = false }) {
  const [showUrl, setShowUrl] = useState(false);
  const urlRef = useRef(null);
  const inputRef = useRef(null);
  const busy = useRef(false);
  const mounted = useRef(false);
  const [uploading, setUploading] = useState(false);
  const inputId = useId();
  const { pickMedia, isNative } = useNativeCamera();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const upload = async (source) => {
    if ((!isNative && !source) || busy.current) return;
    busy.current = true;
    setUploading(true);
    onUploadingChange?.(true);
    try {
      const file = isNative ? await pickMedia() : source;
      if (!file || !mounted.current) return;
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      if (!mounted.current) return;
      if (!file_url) throw new Error("The upload did not return a link. Please try again.");
      onChange(file_url);
      setShowUrl(false);
    } catch (error) {
      // A swallowed failure here meant the post quietly shipped WITHOUT the
      // photo the fan thought they attached.
      toast({
        title: "Upload failed",
        description: error?.message || "Couldn't upload that file — please try again.",
        variant: "destructive",
      });
    } finally {
      busy.current = false;
      if (mounted.current) {
        setUploading(false);
        onUploadingChange?.(false);
      }
    }
  };

  const attach = () => {
    if (busy.current) return;
    selectionChanged();
    if (isNative) upload();
    else inputRef.current?.click();
  };
  const picker = !isNative && (
    <input
      ref={inputRef}
      id={inputId}
      type="file"
      accept="image/*,video/*"
      className="hidden"
      disabled={uploading}
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Let the same file be chosen after removing it.
        e.target.value = "";
        upload(file);
      }}
    />
  );

  useEffect(() => {
    if (showUrl) urlRef.current?.focus();
  }, [showUrl]);

  if (composer) {
    const owned = Boolean(appParams.supabaseUrl && value?.startsWith(appParams.supabaseUrl + "/storage/v1/object/public/"));
    const video = /\.(mp4|webm|mov|ogg)(\?|$)/i.test(value || "");
    return (
      <div className="press-upload" aria-busy={uploading}>
        {picker}
        <div>
          <button type="button" disabled={uploading} onClick={attach}>
            {uploading ? <LoaderCircle className="motion-safe:animate-spin" size={17} /> : <ImagePlus size={17} />}
            {uploading ? "Uploading…" : value ? "Replace media" : isNative ? "Add photo" : "Photo or video"}
          </button>
          {!value && (
            <button type="button" disabled={uploading} aria-expanded={showUrl}
              onClick={() => { selectionChanged(); setShowUrl(!showUrl); }}>
              <Link2 size={16} /> Media URL
            </button>
          )}
          {value && (
            <button type="button" disabled={uploading} onClick={() => { onChange(""); setShowUrl(false); }}>
              <X size={16} /> Remove
            </button>
          )}
        </div>
        {owned && !showUrl && (
          <button className="press-attachment" type="button" onClick={() => setShowUrl(true)} disabled={uploading}>
            {video ? <Film size={22} /> : <img key={value} src={value} alt="" onError={event => { event.currentTarget.hidden = true; }} />}
            <span>{video ? "Video attached" : "Image attached"}<small>View or change media link</small></span>
            <Pencil size={15} />
          </button>
        )}
        {(showUrl || (value && !owned)) && (
          <label>
            <span className="sr-only">Photo, GIF or video URL</span>
            <input ref={urlRef} type="url" inputMode="url" placeholder="https://…" autoComplete="off"
              autoCapitalize="off" spellCheck="false" disabled={uploading} value={value || ""}
              onChange={e => onChange(e.target.value)} />
            <small>Only media from approved hosts will appear. Upload a file if unsure.</small>
          </label>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          placeholder="Image / GIF / video URL (optional)"
          aria-label="Media URL"
          disabled={uploading}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 rounded-none text-sm"
        />
        {picker}
        <button type="button" onClick={attach} disabled={uploading} className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1 border border-border px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors hover:border-primary hover:text-foreground ${uploading ? "pointer-events-none opacity-60" : ""}`}>
          <Paperclip className="h-3.5 w-3.5" /> {uploading ? "…" : "Attach"}
        </button>
        {value && (
          <button type="button" disabled={uploading} onClick={() => onChange("")} className="flex h-11 w-11 shrink-0 items-center justify-center border border-border text-muted-foreground hover:text-destructive" aria-label="Remove media">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

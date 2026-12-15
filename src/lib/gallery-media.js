import { safeUserHref } from "./safe-url.js";

// Gallery links can be an uploaded file or an embedded video URL. A signed
// storage URL with a "?v=" cache key is not a YouTube watch link.
export function getYoutubeId(value) {
  const raw = String(value || "").trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    const host = url.hostname.replace(/^(?:www|m|music)\./, "");
    const [route, id] = url.pathname.split("/").filter(Boolean);
    let key = "";
    if (host === "youtu.be") key = route;
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (route === "watch") key = url.searchParams.get("v");
      else if (["embed", "shorts", "live", "v"].includes(route)) key = id;
    }
    return /^[\w-]{11}$/.test(key || "") ? key : "";
  } catch {
    return "";
  }
}

function mediaHref(value) {
  const url = safeUserHref(value);
  return /^(?:https?:\/\/|\/)/i.test(url) ? url : "";
}

export function galleryMedia(item, localGalleryPoster) {
  const photo = item.media_type === "photo";
  const video = item.media_type === "video" || item.media_type === "youtube";
  const youtubeId = video ? getYoutubeId(item.embed_url) || getYoutubeId(item.media_url) : "";
  const source = mediaHref(item.media_url) || mediaHref(item.embed_url);
  const upload = item.media_type === "video" && !youtubeId && source;
  const custom = mediaHref(item.thumbnail_url);
  const posters = [custom];
  if (photo) posters.push(source);
  if (upload) posters.push(localGalleryPoster(upload));
  if (youtubeId) posters.push(
    "https://i.ytimg.com/vi/" + youtubeId + "/hqdefault.jpg",
    "https://img.youtube.com/vi/" + youtubeId + "/mqdefault.jpg"
  );
  return {
    source,
    upload: upload || "",
    youtubeId,
    posters: [...new Set(posters.filter(url => url && (!upload || url !== upload)))],
  };
}

// Only used on the silent preview element. Keep signed query strings and any
// deliberate start fragment intact, and never seek the full player for a poster.
export const galleryFrameUrl = url => url.includes("#") ? url : url + "#t=0.1";

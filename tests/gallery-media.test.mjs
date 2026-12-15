import test from "node:test";
import assert from "node:assert/strict";
import { galleryFrameUrl, galleryMedia, getYoutubeId } from "../src/lib/gallery-media.js";

const video = "https://example.test/clip.mp4?token=abc&v=V99DG7Y4R7f";
const thumbnail = "https://example.test/poster.jpg";
const local = "/gallery-posters/clip.jpg";

test("uploaded videos try the edited thumbnail before their local still, including a signed source", () => {
  const lookup = url => url === video ? local : "";
  const item = { media_type: "video", media_url: video, thumbnail_url: thumbnail };
  const media = galleryMedia(item, lookup);
  assert.equal(media.upload, video);
  assert.equal(media.youtubeId, "");
  assert.deepEqual(media.posters, [thumbnail, local]);
  for (const missing of [null, "", " ", "javascript:bad", video, local]) {
    assert.deepEqual(galleryMedia({ ...item, thumbnail_url: missing }, lookup).posters, [local]);
  }
  assert.deepEqual(galleryMedia({ ...item, media_url: "", embed_url: video }, lookup).posters, [thumbnail, local]);
});

test("missing stills allow a fractional-second preview without modifying the full video", () => {
  const media = galleryMedia({ media_type: "video", media_url: video }, () => "");
  assert.deepEqual(media.posters, []);
  assert.equal(galleryFrameUrl(media.upload), video + "#t=0.1");
  assert.equal(galleryFrameUrl(video + "#t=2"), video + "#t=2");
  assert.equal(media.upload, video);
});

test("YouTube watch, short, live and embedded links share an image fallback and player ID", () => {
  const id = "V99DG7Y4R7f";
  for (const link of [
    "https://www.youtube.com/watch?list=my-list&v=" + id,
    "https://m.youtube.com/shorts/" + id + "?feature=share",
    "https://youtube.com/live/" + id,
    "https://www.youtube-nocookie.com/embed/" + id,
    "https://youtu.be/" + id + "?si=example",
    "youtube.com/watch?v=" + id,
    id,
  ]) {
    assert.equal(getYoutubeId(link), id);
  }
  for (const link of ["", null, video, "https://example.test/embed/" + id, "https://youtube.com.evil.test/watch?v=" + id, "https://youtu.be/abc"]) {
    assert.equal(getYoutubeId(link), "");
  }
  const media = galleryMedia({ media_type: "youtube", media_url: "https://youtu.be/" + id, thumbnail_url: thumbnail });
  assert.equal(media.upload, "");
  assert.deepEqual(media.posters, [thumbnail, "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg", "https://img.youtube.com/vi/" + id + "/mqdefault.jpg"]);
});

test("a photo with a broken preview can fall through to the original, without duplicate attempts", () => {
  const item = { media_type: "photo", media_url: "/original.jpg", thumbnail_url: thumbnail };
  assert.deepEqual(galleryMedia(item).posters, [thumbnail, "/original.jpg"]);
  assert.deepEqual(galleryMedia({ ...item, thumbnail_url: item.media_url }).posters, ["/original.jpg"]);
  assert.deepEqual(galleryMedia({ media_type: "facebook", embed_url: "https://www.facebook.com/video" }).posters, []);
});

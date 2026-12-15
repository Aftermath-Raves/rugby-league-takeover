import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { localGalleryPoster } from "../src/lib/gallery-posters.js";
import { galleryMedia } from "../src/lib/gallery-media.js";

const root = "https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/";
const clips = [
  "migrated/72a1ceda0_1000117946.mp4",
  "uploads/1783057058783-cpcoia-1000104675.mp4",
  "uploads/1783058242942-tw7olj-1000104060.mp4",
  "uploads/1783057937205-q451g3-1000103999.mp4",
  "uploads/1783057182660-aoq62y-1000105581.mp4",
  "uploads/1783054672649-k4b5gl-1000118600.mp4",
];

test("each legacy gallery video resolves a different shipped WebP without video playback", () => {
  const posters = new Set();
  for (const clip of clips) {
    const url = root + clip;
    const poster = localGalleryPoster(url);
    assert.match(poster, /^\/gallery-posters\/[\w-]+\.webp$/);
    const asset = readFileSync(new URL("../public" + poster, import.meta.url));
    assert.equal(asset.toString("ascii", 0, 4), "RIFF");
    assert.equal(asset.toString("ascii", 8, 12), "WEBP");
    assert.equal(asset.readUInt32LE(4) + 8, asset.length);
    assert.equal(localGalleryPoster(url + "?v=2#t=0.1"), poster);
    assert.equal(galleryMedia({ media_type: "video", media_url: url }, localGalleryPoster).posters[0], poster);
    posters.add(poster);
  }
  assert.equal(posters.size, clips.length);
});

test("unrelated media cannot borrow an existing cover", () => {
  for (const value of [null, "", "https://example.test/" + clips[0], root + clips[0] + ".mp4",
    root + "uploads/" + clips[0].split("/")[1], root + "new-upload.mp4"]) {
    assert.equal(localGalleryPoster(value), "");
  }
});

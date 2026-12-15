import test from "node:test";
import assert from "node:assert/strict";
import { captureVideoFrame } from "../src/components/admin/galleryVideoFrame.js";

function setup(t, props = {}) {
  const video = {
    duration: 2, videoWidth: 1080, videoHeight: 1920, readyState: 2,
    load() {},
    removeAttribute(key) { delete this[key]; },
    ...props,
  };
  const canvas = {
    getContext: () => ({ drawImage() {} }),
    toBlob: (done, type) => done(new Blob(["jpeg"], { type })),
  };
  const original = globalThis.document;
  globalThis.document = { createElement: (tag) => tag === "video" ? video : canvas };
  t.after(() => { globalThis.document = original; });
  const revoke = t.mock.method(URL, "revokeObjectURL");
  const controller = new AbortController();
  const result = captureVideoFrame(new Blob(["video"]), controller.signal);
  const src = video.src;
  const checkCleanup = () => {
    assert.equal(video.src, undefined);
    assert.equal(video.onseeked, null);
    assert.equal(revoke.mock.callCount(), 1);
    assert.deepEqual(revoke.mock.calls[0].arguments, [src]);
  };
  return { video, canvas, controller, result, checkCleanup };
}

test("captures a scaled portrait JPEG after the seek, never the unready frame", async (t) => {
  const { video, canvas, result, checkCleanup } = setup(t);
  assert.equal(video.playsInline, true);
  assert.equal(video.muted, true);
  video.onloadedmetadata();
  assert.equal(video.currentTime, 0.4);
  video.seeking = true;
  video.onloadeddata();
  assert.equal(canvas.width, undefined);
  video.seeking = false;
  video.onseeked();
  assert.equal((await result).type, "image/jpeg");
  assert.deepEqual([canvas.width, canvas.height], [720, 1280]);
  checkCleanup();
});

test("clips without duration use their first decoded frame without upscaling", async (t) => {
  const { video, canvas, result, checkCleanup } = setup(t, { duration: Infinity, videoWidth: 320, videoHeight: 180 });
  video.onloadedmetadata();
  video.onloadeddata();
  await result;
  assert.deepEqual([canvas.width, canvas.height], [320, 180]);
  checkCleanup();
});

test("an unsupported codec releases the video and signals an unavailable cover", async (t) => {
  const { video, result, checkCleanup } = setup(t);
  video.onerror();
  await assert.rejects(result, /video frame/);
  checkCleanup();
});

test("a late JPEG cannot win after changing or clearing the source", async (t) => {
  const { video, canvas, controller, result, checkCleanup } = setup(t);
  let finishEncoding;
  canvas.toBlob = (done) => { finishEncoding = done; };
  video.onloadeddata();
  controller.abort();
  finishEncoding(new Blob(["late"]));
  await assert.rejects(result, { name: "AbortError" });
  checkCleanup();
});

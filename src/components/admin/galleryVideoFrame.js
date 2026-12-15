// Work from the local file so capture doesn't depend on storage CORS, a second
// video download or the public gallery's ability to seek on iOS.
export function captureVideoFrame(file, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);

    const video = document.createElement("video");
    const src = URL.createObjectURL(file);
    let drawing = false;
    let finished = false;
    const timeout = setTimeout(() => finish(), 12000);
    const abort = () => finish(null, signal.reason);

    function finish(blob, error) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      video.onerror = video.onloadedmetadata = video.onloadeddata = video.onseeked = null;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(src);
      if (blob?.size) resolve(blob);
      else reject(error || new Error("Could not read a video frame"));
    }

    function draw() {
      if (drawing || finished || video.seeking || video.readyState < 2) return;
      drawing = true;
      const { videoWidth: width, videoHeight: height } = video;
      if (!width || !height) return finish();

      try {
        const scale = Math.min(1, 1280 / Math.max(width, height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(finish, "image/jpeg", 0.86);
      } catch {
        finish();
      }
    }

    signal.addEventListener("abort", abort, { once: true });
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onerror = () => finish();
    video.onloadedmetadata = () => {
      // Move past the opening fade. Streams without a duration use loadeddata.
      if (Number.isFinite(video.duration) && video.duration > 0) {
        try {
          video.currentTime = Math.min(1, video.duration * 0.2);
        } catch {
          draw();
        }
      }
    };
    video.onloadeddata = video.onseeked = draw;
    video.src = src;
    video.load();
  });
}

// Makes a prescription photo small away from the screen's own thread, so the app never stands still (src/photoWorker.web.js).
// In: { photo: ImageBitmap or photo file, steps: [[longest side, [JPEG qualities]]], maxBytes }. Out, on the port: { blob } or { failed }.
self.onmessage = async ({ data, ports: [reply] }) => {
  let image;
  try {
    const { photo, steps, maxBytes } = data;
    image = photo instanceof Blob ? await createImageBitmap(photo) : photo;
    const longest = Math.max(image.width, image.height);
    let blob;
    for (const [maxSide, qualities] of steps) {
      const scale = Math.min(1, maxSide / longest);
      const canvas = new OffscreenCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
      const context = canvas.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of qualities) {
        blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
        if (blob.size <= maxBytes) { reply.postMessage({ blob }); return; }
      }
    }
    reply.postMessage({ blob });
  } catch {
    reply.postMessage({ failed: true });
  } finally {
    image?.close();
  }
};
if (typeof OffscreenCanvas === 'function' && OffscreenCanvas.prototype.convertToBlob) self.postMessage('ready');

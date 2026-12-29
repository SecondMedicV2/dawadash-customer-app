const READY_MS = 5_000;
const WORK_MS = 45_000;
let starting = null;

function start() {
  return new Promise((resolve) => {
    let worker;
    let tooSlow = null;
    const give = (result) => {
      clearTimeout(tooSlow); // else it would stop a working worker later
      if (!result) { worker?.terminate(); starting = null; } // tried again for the next photo
      resolve(result);
    };
    tooSlow = setTimeout(() => give(null), READY_MS);
    try {
      worker = new Worker('/photo-worker.js');
      worker.onmessage = ({ data }) => { if (data === 'ready') give(worker); };
      worker.onerror = () => give(null);
    } catch {
      give(null);
    }
  });
}

/** Started when the scanner opens, so it is ready by the time the photo is taken. */
export function warmPhotoWorker() {
  starting = starting || start();
  return starting;
}

/** The small JPEG, made on another thread; null when this phone cannot do that. */
export async function shrinkInBackground(photo, steps, maxBytes) {
  const worker = await warmPhotoWorker();
  if (!worker) return null;
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const give = (blob) => { clearTimeout(timer); port1.close(); resolve(blob || null); };
    const timer = setTimeout(() => { worker.terminate(); starting = null; give(null); }, WORK_MS);
    port1.onmessage = ({ data }) => give(data.blob);
    try {
      worker.postMessage({ photo, steps, maxBytes }, [port2]);
    } catch {
      give(null);
    }
  });
}

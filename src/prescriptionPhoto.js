import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';
import { PRESCRIPTION_IMAGE_MAX_BYTES } from './prescriptionPolicy.mjs';
import { shrinkInBackground } from './photoWorker';

export function removeTemporaryPhoto(uri) {
  if (!uri) return;
  if (uri.startsWith('blob:')) {
    URL.revokeObjectURL(uri);
  } else if (uri.startsWith('file:')) {
    try {
      const cache = Paths.cache.uri.replace(/\/$/, '') + '/';
      if (uri.startsWith(cache)) new File(uri).delete();
    } catch {
      // The platform can also clear files from its app cache.
    }
  }
}

// Longest side in pixels, then the JPEG qualities to try at that size. Each size is drawn once. The last one is far
// below the limit for any photo, so a prescription is never refused for its size.
const STEPS = [[2200, [0.7, 0.5]], [1600, [0.6, 0.45]], [1200, [0.5]], [900, [0.4]]];

/** A picture without a file (website only), for phones where the background worker does not run. */
async function asFile(photo) {
  const image = photo instanceof Blob ? await createImageBitmap(photo) : photo;
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, STEPS[0][0] / Math.max(image.width, image.height));
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.95); });
  if (!blob) throw new Error('The photo could not be read.');
  return { uri: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
}

/**
 * The photo as a JPEG file of at most 500 KB, as sharp as that allows.
 * asset: { photo } from the website's camera, or { uri, width, height } from the phone.
 */
export async function compressPrescriptionPhoto({ photo, ...asset }) {
  if (photo) {
    const small = await shrinkInBackground(photo, STEPS, PRESCRIPTION_IMAGE_MAX_BYTES);
    if (small) return small;
  }
  await new Promise((done) => { setTimeout(done, 300); }); // from here the phone is busy: first show that it is attached
  if (!photo) return shrink(asset);
  const file = await asFile(photo);
  try {
    return await shrink(file);
  } finally {
    removeTemporaryPhoto(file.uri);
  }
}

async function shrink(asset) {
  const longestSide = Math.max(asset.width, asset.height);
  let smallest = null;
  for (const [maxSide, qualities] of STEPS) {
    const context = ImageManipulator.manipulate(asset.uri);
    try {
      if (longestSide > maxSide) context.resize(asset.width >= asset.height ? { width: maxSide } : { height: maxSide });
      const image = await context.renderAsync();
      try {
        for (const compress of qualities) {
          const { uri } = await image.saveAsync({ format: SaveFormat.JPEG, compress });
          smallest = await (await fetch(uri)).blob();
          removeTemporaryPhoto(uri);
          if (smallest.size <= PRESCRIPTION_IMAGE_MAX_BYTES) return smallest;
        }
      } finally {
        image.release();
      }
    } finally {
      context.release();
    }
  }
  return smallest;
}

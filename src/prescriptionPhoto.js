import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';
import { PRESCRIPTION_IMAGE_MAX_BYTES } from './prescriptionPolicy.mjs';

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

/** The photo as a JPEG file of at most 500 KB, as sharp as that allows. */
export async function compressPrescriptionPhoto(asset) {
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

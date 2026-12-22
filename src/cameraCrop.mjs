/** The part of a video that is on screen when it covers a box (CSS object-fit: cover), in video pixels. */
export function visibleCrop(videoWidth, videoHeight, boxWidth, boxHeight) {
  const scale = Math.max(boxWidth / videoWidth, boxHeight / videoHeight);
  const width = Math.min(videoWidth, Math.round(boxWidth / scale));
  const height = Math.min(videoHeight, Math.round(boxHeight / scale));
  return { x: Math.round((videoWidth - width) / 2), y: Math.round((videoHeight - height) / 2), width, height };
}

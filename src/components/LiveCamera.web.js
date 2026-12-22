import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { visibleCrop } from '../cameraCrop.mjs';

const CONSTRAINTS = {
  audio: false,
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } },
};

/**
 * The back camera, live, filling its parent. onLive(true) once a picture is on screen; onLive(false) when there is no
 * camera, it was refused, or it stopped. The camera is off whenever this is unmounted or the page is in the background.
 * ref.capture() returns what is visible in the frame as { uri, width, height }.
 */
export function LiveCamera({ ref, onLive }) {
  const video = useRef(null);

  useEffect(() => {
    let stream = null;
    let session = 0;

    const stop = () => {
      session += 1;
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      onLive(false);
    };
    const start = async () => {
      const mine = ++session;
      try {
        const next = await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
        if (mine !== session) {
          next.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = next;
        next.getVideoTracks()[0].addEventListener('ended', () => { if (stream === next) stop(); });
        video.current.srcObject = next;
        await video.current.play();
        if (mine === session) onLive(true);
      } catch {
        if (mine === session) stop();
      }
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [onLive]);

  useImperativeHandle(ref, () => ({
    async capture() {
      const el = video.current;
      const crop = visibleCrop(el.videoWidth, el.videoHeight, el.clientWidth, el.clientHeight);
      const canvas = document.createElement('canvas');
      canvas.width = crop.width;
      canvas.height = crop.height;
      canvas.getContext('2d').drawImage(el, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
      const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.95); });
      if (!blob) throw new Error('The camera gave no picture.');
      return { uri: URL.createObjectURL(blob), width: crop.width, height: crop.height, mimeType: 'image/jpeg' };
    },
  }), []);

  return (
    <video ref={video} autoPlay muted playsInline aria-label="Live camera"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
  );
}

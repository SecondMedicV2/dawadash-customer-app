import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { visibleCrop } from '../cameraCrop.mjs';

const CONSTRAINTS = {
  audio: false,
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } },
};

/**
 * The back camera, live, filling its parent. onLive(true) once a picture is on screen; onLive(false) when there is no
 * camera, it was refused, or it stopped. The camera is off whenever this is unmounted or the page is in the background.
 * ref.capture() freezes the picture and returns what is visible in the frame as { photo }, without making a file of it:
 * on a slow phone that takes seconds, and the customer must not wait for it.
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
      el.pause();
      try {
        return { photo: await createImageBitmap(el, crop.x, crop.y, crop.width, crop.height) };
      } catch (error) {
        el.play().catch(() => undefined);
        throw error;
      }
    },
    resume() { video.current?.play().catch(() => undefined); },
  }), []);

  return (
    <video ref={video} autoPlay muted playsInline aria-label="Live camera"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
  );
}

/**
 * The phone's own camera app. Resolves to { canceled } or { assets: [{ photo: File }] } as soon as the photo exists:
 * expo-image-picker opens the whole picture first (several seconds for a big one) only to tell its size.
 */
export function openPhoneCamera() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    Object.assign(input, { type: 'file', accept: 'image/*' });
    input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    const done = () => {
      const photo = input.files?.[0];
      input.remove();
      resolve(photo ? { assets: [{ photo }] } : { canceled: true });
    };
    input.addEventListener('change', done);
    input.addEventListener('cancel', done);
    document.body.appendChild(input);
    input.click();
  });
}

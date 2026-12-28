import { isAtAddress } from './locationService.mjs';

const clean = (v) => String(v || '').trim();
const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();

/** The form after the customer picks a place. While still at the edited address, the words already there stay. */
export function fillFromPlace(form, picked, address = null) {
  const { area, city, pincode } = picked.place || {};
  const staying = Boolean(address) && isAtAddress(address, picked);
  const choose = (found, typed) => (staying ? clean(typed) || found || '' : found || clean(typed));
  const oldPin = address && !staying && same(form.pincode, address.pincode);
  return {
    ...form,
    locality: choose(area, form.locality),
    city: choose(city, form.city),
    pincode: oldPin ? pincode || '' : choose(pincode, form.pincode), // another place never keeps the old pin code
  };
}

export function addressProblem(form) {
  if (clean(form.addressLine).length < 4) return 'Enter the house number, street or landmark.';
  if (!clean(form.locality)) return 'Enter the area.';
  if (!clean(form.city)) return 'Enter the city.';
  if (!/^\d{6}$/.test(clean(form.pincode))) return 'Enter a valid 6-digit pin code.';
  return null;
}

/** The area, city or pin code now names another place, so the saved map point may be wrong. */
export function namesAnotherPlace(form, address) {
  return !['locality', 'city', 'pincode'].every((k) => same(form[k], address[k]));
}

/**
 * What to save. picked: { lat, lng, exact } or null. Only a GPS spot is exact enough to guide the rider to the door.
 * pin: the exact spot, null to forget the old one, left out to keep it.
 */
export function addressPayload(form, { picked = null, address = null, isFirst = false } = {}) {
  const payload = {
    label: clean(form.label) || 'Home',
    addressLine: clean(form.addressLine),
    locality: clean(form.locality),
    city: clean(form.city),
    pincode: clean(form.pincode),
  };
  if (picked) Object.assign(payload, { latitude: picked.lat, longitude: picked.lng });
  if (!address) payload.isDefault = isFirst;
  if (picked) payload.pin = picked.exact ? { lat: picked.lat, lng: picked.lng } : null;
  else if (address && (namesAnotherPlace(form, address) || !same(form.addressLine, address.addressLine))) payload.pin = null;
  return payload;
}

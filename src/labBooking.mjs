// Rules shared by the lab booking screens. The API checks all of them again (apps/backend/src/lab/bookings.js).
import { haversineKm } from './locationService.mjs';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const IST = 5.5 * HOUR;
const FIRST_HOUR = 6;
const LAST_HOUR = 19;
const LEAD_HOURS = 2;
const DAYS_AHEAD = 7;

const hourText = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const dayText = (ist) => new Date(ist).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "Fri, 25 Dec, 7 AM–8 AM" in Indian time, whatever the phone is set to. */
export function slotText(iso) {
  const at = Date.parse(iso) + IST;
  const h = new Date(at).getUTCHours();
  return `${dayText(at)}, ${hourText(h)}–${hourText(h + 1)}`;
}

/** Days with their free visit times, from two hours ahead for a week. */
export function visitDays(now = Date.now()) {
  const today = Math.floor((now + IST) / DAY) * DAY;
  const days = [];
  for (let d = 0; d <= DAYS_AHEAD; d += 1) {
    const slots = [];
    for (let h = FIRST_HOUR; h <= LAST_HOUR; h += 1) {
      const at = today + d * DAY + h * HOUR - IST;
      if (at >= now + LEAD_HOURS * HOUR) slots.push({ iso: new Date(at).toISOString(), label: `${hourText(h)}–${hourText(h + 1)}` });
    }
    if (slots.length) days.push({ label: d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : dayText(today + d * DAY), slots });
  }
  return days;
}

/** What is still missing or wrong in the booking form, or null. */
export function bookingProblem({ name, age, gender, phone, addressLine, pincode, slotStart }) {
  if (name.trim().length < 2) return 'Enter the patient’s full name.';
  if (!/^\d{1,3}$/.test(age.trim()) || Number(age) > 120) return 'Enter the patient’s age in years.';
  if (!gender) return 'Choose the patient’s gender.';
  if (!/^[6-9]\d{9}$/.test(phone)) return 'Enter a valid 10-digit mobile number.';
  if (addressLine.trim().length < 8) return 'Enter the full address: house, street and area.';
  if (!/^\d{6}$/.test(pincode)) return 'Enter a valid 6-digit PIN code.';
  if (!slotStart) return 'Choose a date and time for the visit.';
  return null;
}

const LUCKNOW = { lat: 26.8467, lng: 80.9462 };
/** Within about 60 km of the city centre: a spot further away cannot be the home that is visited. */
export const isNearLucknow = (at) => haversineKm(LUCKNOW.lat, LUCKNOW.lng, at.lat, at.lng) <= 60;

const OPEN = new Set(['BOOKED', 'ACCEPTED', 'ASSIGNED', 'ON_THE_WAY', 'COLLECTED']);
/** Something can still change: worth checking the server for news. */
export const isOpenBooking = (b) => OPEN.has(b.status) || (b.status === 'PAID' && !b.reportUploadedAt);
export const canChangeBooking = (b) => ['BOOKED', 'ACCEPTED', 'ASSIGNED'].includes(b.status);

export function bookingBadge(b) {
  if (b.reportUploadedAt) return { text: 'Report ready', tone: 'ok' };
  return {
    BOOKED: { text: 'Waiting for confirmation', tone: 'warn' },
    ACCEPTED: { text: 'Accepted', tone: 'mint' },
    ASSIGNED: { text: 'Technician confirmed', tone: 'mint' },
    ON_THE_WAY: { text: 'Technician on the way', tone: 'mint' },
    COLLECTED: { text: 'Payment due', tone: 'warn' },
    PAID: { text: 'Paid, report pending', tone: 'mint' },
    DECLINED: { text: 'Could not be done', tone: 'err' },
    CANCELLED: { text: 'Cancelled', tone: 'soft' },
  }[b.status] || { text: b.status, tone: 'soft' };
}

/** The steps shown on a booking, each with whether it has happened. */
export function bookingSteps(b) {
  const reached = ['BOOKED', 'ACCEPTED', 'ASSIGNED', 'ON_THE_WAY', 'COLLECTED', 'PAID'].indexOf(b.status);
  return [
    ['Booking accepted', reached >= 1],
    ['Technician confirmed', reached >= 2],
    ['Technician on the way', reached >= 3],
    ['Sample collected', reached >= 4],
    ['Payment received', reached >= 5],
    ['Report ready', Boolean(b.reportUploadedAt)],
  ].map(([label, done]) => ({ label, done }));
}

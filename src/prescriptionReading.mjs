// What the customer sees after a prescription is read, and the ways to reach the pharmacy when it cannot be.

export const READING_MESSAGES = {
  handwriting: ['We could not read the handwriting', 'Please call the pharmacy or send them the prescription on WhatsApp. They will read it for you.'],
  not_a_prescription: ['This does not look like a prescription', 'Scan again with the whole paper in the frame, or send it to the pharmacy.'],
  file_missing: ['The photo did not upload', 'Check your internet connection and scan again, or contact the pharmacy.'],
  daily_limit: ['Too many scans today', 'Please call the pharmacy or send them the prescription on WhatsApp.'],
  reader_unavailable: ['We could not read it right now', 'Your prescription is attached. Please call the pharmacy or send it to them on WhatsApp.'],
  no_store: ['No pharmacy selected', 'Your prescription is attached. Choose a pharmacy near you, then scan again.'],
};

/** 10-digit Indian number, or null. */
export function indianPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.length === 10 ? digits : null;
}

export function callUrl(raw) {
  const phone = indianPhone(raw);
  return phone ? `tel:+91${phone}` : null;
}

/** WhatsApp chat with the message ready to send. null for a landline: WhatsApp needs a mobile number. */
export function whatsappChatUrl(raw, message) {
  const phone = indianPhone(raw);
  return phone && /^[6-9]/.test(phone) ? `https://wa.me/91${phone}?text=${encodeURIComponent(message)}` : null;
}

export function whatsappUrl({ phone, pharmacyName, customerName, shareLink, missing = [] }) {
  const lines = [
    `Hello ${pharmacyName || ''}`.trim() + ',',
    shareLink
      ? 'Please read my prescription and tell me which medicines you have.'
      : 'I want to order the medicines on my prescription. I am sending the photo in this chat.',
    shareLink ? `Prescription (link works for 24 hours): ${shareLink}` : null,
    missing.length ? `I could not add in the app: ${missing.join(', ')}` : null,
    customerName || null,
  ].filter(Boolean);
  return whatsappChatUrl(phone, lines.join('\n\n'));
}

const label = (item) => {
  const strength = String(item.strength || '').trim();
  return strength && !item.name.includes(strength) ? `${item.name} ${strength}` : item.name;
};

/** Splits a reading into the groups shown on screen. */
export function summarizeReading(reading) {
  const items = (reading?.items || []).map((it) => ({ ...it, label: label(it) }));
  const by = (...statuses) => items.filter((it) => statuses.includes(it.status));
  const added = by('matched');
  const choose = by('choose');
  const notAdded = by('unavailable', 'unclear', 'not_online');
  return {
    added,
    choose,
    notAdded,
    missingNames: by('unavailable').map((it) => it.label),
    needsPharmacy: notAdded.length > 0 || items.length === 0,
  };
}

/** Cart after adding the medicines: never lowers what is already there, never exceeds stock. */
export function mergeIntoCart(cart, matched) {
  const next = { ...cart };
  for (const { item, quantity } of matched) {
    next[item.id] = Math.min(Math.max(next[item.id] || 0, quantity), item.stockQuantity);
  }
  return next;
}

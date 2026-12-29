import React, { useEffect, useRef, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Btn, Card, confirmAction, Icon, notify, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { inrPaise } from '../apiClient';
import { isAtAddress } from '../locationService.mjs';
import { bookingBadge, bookingProblem, bookingSteps, canChangeBooking, isNearLucknow, slotText, visitDays } from '../labBooking.mjs';
import { labKind } from '../labKind.mjs';
import { Drawing } from '../components/Drawing';
import { C } from '../theme';

const GENDERS = [['FEMALE', 'Female'], ['MALE', 'Male'], ['OTHER', 'Other']];
const newRequestId = () => globalThis.crypto?.randomUUID?.()
  || 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
const call = (phone) => Linking.openURL(`tel:${phone}`).catch(() => notify('Call unavailable', phone));

function Chip({ label, selected, onPress, disabled }) {
  return (
    <Pressable accessibilityRole="radio" aria-checked={selected} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={onPress} style={[s.chip, selected && s.chipOn]}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? C.primaryDark : C.text2 }}>{label}</Text>
    </Pressable>
  );
}

/** Day, then one-hour visit time. */
function SlotPicker({ value, onChange, disabled }) {
  const [days] = useState(() => visitDays());
  const [day, setDay] = useState(0);
  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
        {days.map((d, i) => <Chip key={d.label} label={d.label} selected={i === day} disabled={disabled} onPress={() => { setDay(i); onChange(null); }} />)}
      </ScrollView>
      <View style={s.wrap}>
        {days[day].slots.map((slot) => <Chip key={slot.iso} label={slot.label} selected={slot.iso === value} disabled={disabled} onPress={() => onChange(slot.iso)} />)}
      </View>
    </View>
  );
}

export function Sheet({ title, onClose, footer, children }) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.head}>
            <Text accessibilityRole="header" style={{ flex: 1, fontSize: 18, fontWeight: '800' }}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.close}><Icon name="close" size={22} color={C.text2} /></Pressable>
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 12, paddingBottom: 4 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer}
        </View>
      </View>
    </Modal>
  );
}

const Label = ({ children }) => <Text style={{ fontSize: 14, fontWeight: '700', marginTop: 4 }}>{children}</Text>;
const Problem = ({ text }) => (text ? <Text accessibilityRole="alert" style={{ fontSize: 13, fontWeight: '600', color: C.errText }}>{text}</Text> : null);

function Total({ items }) {
  return (
    <View style={s.summary}>
      {items.map((item) => (
        <View key={item.id} style={s.row}>
          <Text style={{ flex: 1, fontSize: 13, color: C.text2 }}>{item.name}</Text>
          <Text style={{ fontSize: 13, fontWeight: '600' }}>{inrPaise(item.pricePaise)}</Text>
        </View>
      ))}
      <View style={s.row}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '800' }}>Total</Text>
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.primaryDark }}>{inrPaise(items.reduce((sum, i) => sum + i.pricePaise, 0))}</Text>
      </View>
    </View>
  );
}

/** Who, where and when, for the chosen tests. `items` come from the price list (price in rupees). */
export function LabBookingSheet({ items, onClose, onBooked }) {
  const { user, addresses, addressPins, selectedAddressId, placeLabBooking, locateHere } = useApp();
  const pinOf = (a) => { const pin = addressPins[a?.id]; return pin && isNearLucknow(pin) ? { lat: pin.lat, lng: pin.lng } : null; };
  const addressFields = (a) => ({ addressId: a?.id || null, location: pinOf(a), placeLabel: '', addressLine: a ? [a.addressLine, a.locality, a.city].filter(Boolean).join(', ') : '', pincode: a?.pincode || '' });
  const [form, setForm] = useState(() => ({
    name: user?.fullName || '', age: '', gender: '', phone: String(user?.rawPhone || ''), slotStart: null,
    ...addressFields(addresses.find((a) => a.id === selectedAddressId) || addresses[0]),
  }));
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(!form.location);
  const [locationNote, setLocationNote] = useState(null);
  const requestId = useRef(newRequestId()); // one per opened form, so a retry never books twice
  const set = (patch) => { setForm((prev) => ({ ...prev, ...patch })); setProblem(null); };
  const priced = items.map((item) => ({ id: item.id, name: item.name, pricePaise: item.price * 100 }));

  // The current location is read when the form opens. It is used only if it fits: at the chosen address, or with no address yet.
  useEffect(() => {
    if (form.location) return undefined;
    let open = true;
    locateHere()
      .then(({ lat, lng, place }) => {
        if (!open || !isNearLucknow({ lat, lng })) return;
        setForm((prev) => {
          const fits = prev.addressId ? isAtAddress(addresses.find((x) => x.id === prev.addressId), { lat, lng }) : !prev.addressLine;
          if (prev.location || !fits) return prev;
          return { ...prev, location: { lat, lng }, placeLabel: place.label, pincode: prev.pincode || place.pincode || '' };
        });
      })
      .catch(() => undefined) // no permission or no signal: the button and the address are still there
      .finally(() => { if (open) setLocating(false); });
    return () => { open = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the form opens
  }, []);

  const addGps = async () => {
    setLocating(true);
    setLocationNote(null);
    try {
      const { lat, lng, place } = await locateHere();
      if (!isNearLucknow({ lat, lng })) {
        setLocationNote('You are outside Lucknow now, so your location was not added. Type the Lucknow address below.');
        return;
      }
      // A saved address is another place: its text goes, what the customer typed stays.
      setForm((prev) => ({
        ...prev,
        location: { lat, lng },
        placeLabel: place.label,
        addressId: null,
        addressLine: prev.addressId ? '' : prev.addressLine,
        pincode: place.pincode || (prev.addressId ? '' : prev.pincode),
      }));
      setProblem(null);
    } catch {
      setLocationNote('Your location was not found. Allow location for this app and try again, or type the address.');
    } finally {
      setLocating(false);
    }
  };

  const submit = async () => {
    const missing = bookingProblem(form);
    if (missing) { setProblem(missing); return; }
    setBusy(true);
    try {
      const booking = await placeLabBooking({
        requestId: requestId.current,
        itemIds: priced.map((i) => i.id),
        totalPaise: priced.reduce((sum, i) => sum + i.pricePaise, 0),
        patient: { name: form.name.trim(), age: Number(form.age), gender: form.gender },
        phone: form.phone,
        addressLine: form.addressLine.trim(),
        pincode: form.pincode,
        location: form.location,
        slotStart: form.slotStart,
      });
      onBooked(booking);
    } catch (err) {
      setProblem(err?.message || 'The booking was not saved. Please try again.');
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Book home collection"
      onClose={onClose}
      footer={(
        <View style={{ gap: 8 }}>
          <Problem text={problem} />
          <Btn title={busy ? 'Booking…' : 'Confirm booking'} disabled={busy} onPress={() => { void submit(); }} style={{ minHeight: 48 }} />
        </View>
      )}
    >
      <Total items={priced} />
      <Text style={s.hint}>Pay the technician by cash or Google Pay after the sample is taken.</Text>

      <Label>Patient</Label>
      <TextInput value={form.name} onChangeText={(name) => set({ name })} accessibilityLabel="Patient full name" placeholder="Patient full name" placeholderTextColor={C.muted} maxLength={80} style={s.input} />
      <View style={[s.wrap, { alignItems: 'center' }]}>
        <TextInput value={form.age} onChangeText={(v) => set({ age: v.replace(/\D/g, '').slice(0, 3) })} accessibilityLabel="Age in years" placeholder="Age" placeholderTextColor={C.muted} keyboardType="number-pad" style={[s.input, { width: 72 }]} />
        {GENDERS.map(([key, label]) => <Chip key={key} label={label} selected={form.gender === key} onPress={() => set({ gender: key })} />)}
      </View>
      <TextInput value={form.phone} onChangeText={(v) => set({ phone: v.replace(/\D/g, '').slice(-10) })} accessibilityLabel="Mobile number" placeholder="10-digit mobile number" placeholderTextColor={C.muted} keyboardType="phone-pad" style={s.input} />

      <Label>Address in Lucknow</Label>
      {addresses.length > 0 && (
        <View style={s.wrap}>
          {addresses.map((a) => <Chip key={a.id} label={a.label || 'Saved address'} selected={form.addressId === a.id} onPress={() => { set(addressFields(a)); setLocationNote(null); }} />)}
        </View>
      )}
      {form.location ? (
        <View style={s.technician}>
          <Icon name="crosshairs-gps" size={22} color={C.primaryDark} />
          <Text style={{ flex: 1, fontSize: 13, color: C.text }}>GPS location added{form.placeLabel ? `: ${form.placeLabel}` : ''}. The technician gets it on the map.</Text>
          <Btn small variant="soft" title="Remove" accessibilityLabel="Remove GPS location" onPress={() => set({ location: null, placeLabel: '' })} style={{ minHeight: 44 }} />
        </View>
      ) : (
        <Btn variant="outline" icon="crosshairs-gps" title={locating ? 'Finding your location…' : 'Use my GPS location'} disabled={locating} onPress={() => { void addGps(); }} style={{ minHeight: 44 }} />
      )}
      {!!locationNote && <Text accessibilityRole="alert" style={{ fontSize: 13, fontWeight: '600', color: C.warnText }}>{locationNote}</Text>}
      <TextInput value={form.addressLine} onChangeText={(addressLine) => set({ addressLine, addressId: null })} accessibilityLabel="Full address" placeholder="House, street and area" placeholderTextColor={C.muted} maxLength={300} style={s.input} />
      <TextInput value={form.pincode} onChangeText={(v) => set({ pincode: v.replace(/\D/g, '').slice(0, 6), addressId: null })} accessibilityLabel="PIN code" placeholder="6-digit PIN code" placeholderTextColor={C.muted} keyboardType="number-pad" style={s.input} />

      <Label>Date and time</Label>
      {items.some((i) => i.fasting) && <Text style={s.hint}>Fasting needed: do not eat for 10–12 hours before. A morning time is best.</Text>}
      <SlotPicker value={form.slotStart} onChange={(slotStart) => set({ slotStart })} disabled={busy} />
    </Sheet>
  );
}

function RescheduleSheet({ booking, onClose }) {
  const { changeLabBooking } = useApp();
  const [slotStart, setSlotStart] = useState(null);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await changeLabBooking(booking.id, 'reschedule', { slotStart });
      onClose();
    } catch (err) {
      setProblem(err?.message || 'The time was not changed. Please try again.');
      setBusy(false);
    }
  };
  return (
    <Sheet title="Change time" onClose={onClose} footer={<View style={{ gap: 8 }}><Problem text={problem} /><Btn title={busy ? 'Saving…' : 'Save new time'} disabled={busy || !slotStart} onPress={() => { void save(); }} style={{ minHeight: 48 }} /></View>}>
      <Text style={s.hint}>Now: {slotText(booking.slotStart)}.{booking.technician ? ' We will confirm a technician again for the new time.' : ''}</Text>
      <SlotPicker value={slotStart} onChange={(v) => { setSlotStart(v); setProblem(null); }} disabled={busy} />
    </Sheet>
  );
}

export function LabBookingCard({ booking: b }) {
  const { changeLabBooking, openLabReport } = useApp();
  const [changing, setChanging] = useState(false);
  const closed = b.status === 'CANCELLED' || b.status === 'DECLINED';
  const badge = bookingBadge(b);
  const cancel = () => confirmAction('Cancel this booking?', `${b.bookingNumber}, ${slotText(b.slotStart)}`, 'Cancel booking', () => {
    changeLabBooking(b.id, 'cancel', {}).catch((err) => notify('Not cancelled', err?.message || 'Please try again.'));
  }, 'Keep it');
  const report = () => openLabReport(b.id).catch((err) => notify('Report did not open', err?.message || 'Please try again.'));

  return (
    <Card style={{ padding: 14, gap: 8 }}>
      <View style={[s.row, { alignItems: 'center' }]}>
        <Text style={{ flex: 1, fontSize: 12, color: C.text2 }}>{b.bookingNumber}</Text>
        <Badge text={badge.text} tone={badge.tone} />
      </View>
      {b.items.map((i) => (
        <View key={i.id} style={[s.row, { alignItems: 'center' }]}>
          <Drawing name={labKind({ name: i.name, kind: String(i.id).startsWith('tc-p') ? 'package' : 'test' })} size={32} />
          <Text style={{ flex: 1, fontSize: 16, fontWeight: '800' }}>{i.name}</Text>
        </View>
      ))}
      <Text style={s.hint}>{slotText(b.slotStart)} · {b.patient.name}</Text>
      <Text style={s.hint}>{b.addressLine}, {b.pincode}</Text>
      {closed && !!b.closeReason && <Text style={s.hint}>Reason: {b.closeReason}</Text>}

      {b.technician && !closed && (
        <View style={s.technician}>
          <Icon name="account-check-outline" size={22} color={C.primaryDark} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '700' }}>{b.technician.name}</Text>
            <Text style={s.hint}>Technician · {b.technician.phone}</Text>
          </View>
          {b.status !== 'PAID' && <Btn small variant="secondary" icon="phone" title="Call" accessibilityLabel="Call technician" onPress={() => { void call(b.technician.phone); }} style={{ minHeight: 44 }} />}
        </View>
      )}

      {!closed && (
        <View style={{ gap: 4 }}>
          {bookingSteps(b).map((step) => (
            <View key={step.label} accessible accessibilityLabel={`${step.label}: ${step.done ? 'done' : 'not yet'}`} style={[s.row, { alignItems: 'center', gap: 8 }]}>
              <Icon name={step.done ? 'check-circle' : 'circle-outline'} size={18} color={step.done ? C.primaryDark : C.muted} />
              <Text style={{ fontSize: 13, color: step.done ? C.text : C.muted, fontWeight: step.done ? '700' : '500' }}>{step.label}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={[s.row, { marginTop: 2 }]}>
        <Text style={{ flex: 1, fontSize: 14, fontWeight: '700' }}>{b.status === 'PAID' ? `Paid by ${b.paymentMethod === 'CASH' ? 'cash' : 'Google Pay / UPI'}` : 'Pay the technician'}</Text>
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.primaryDark }}>{inrPaise(b.totalPaise)}</Text>
      </View>
      {!!b.reportUploadedAt && <Btn title="Open report" icon="file-document-outline" onPress={() => { void report(); }} style={{ minHeight: 48 }} />}
      {canChangeBooking(b) && (
        <View style={s.row}>
          <Btn variant="outline" title="Change time" onPress={() => setChanging(true)} style={{ flex: 1, minHeight: 44 }} />
          <Btn variant="soft" title="Cancel" accessibilityLabel={`Cancel booking ${b.bookingNumber}`} onPress={cancel} style={{ flex: 1, minHeight: 44 }} />
        </View>
      )}
      {changing && <RescheduleSheet booking={b} onClose={() => setChanging(false)} />}
    </Card>
  );
}

/** Pops up anywhere in the app once the sample is taken, until the payment is recorded or the customer closes it. */
export function LabPaymentOverlay() {
  const { labBookings } = useApp();
  const [closed, setClosed] = useState([]);
  const due = labBookings.find((b) => b.status === 'COLLECTED' && !closed.includes(b.id));
  if (!due) return null;
  const close = () => setClosed((prev) => [...prev, due.id]);
  return (
    <Sheet title="Sample collected" onClose={close} footer={<Btn title="OK" onPress={close} style={{ minHeight: 48 }} />}>
      <Text style={{ fontSize: 14, color: C.text2 }}>Please pay {due.technician?.name || 'the technician'}</Text>
      <Text style={{ fontSize: 34, fontWeight: '800', color: C.primaryDark }}>{inrPaise(due.totalPaise)}</Text>
      <Text style={{ fontSize: 14, color: C.text2, lineHeight: 20 }}>Pay by cash, or scan the technician’s Google Pay code. We will show “Payment received” here once it is confirmed.</Text>
      <Text style={s.hint}>{due.bookingNumber} · {due.items.map((i) => i.name).join(', ')}</Text>
    </Sheet>
  );
}

/** The signed-in customer's bookings. */
export function LabBookingList({ onBrowse }) {
  const { user, labBookings, labBookingsError, loadLabBookings } = useApp();
  useEffect(() => { if (user) void loadLabBookings(); }, [user, loadLabBookings]);
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '800' }}>My bookings and reports</Text>
      {user && labBookingsError && (
        <Card style={{ padding: 14, gap: 10 }}>
          <Problem text={labBookingsError} />
          <Btn variant="outline" title="Try again" onPress={() => { void loadLabBookings(); }} />
        </Card>
      )}
      {labBookings.length === 0 && !labBookingsError && (
        <Card style={{ alignItems: 'center', padding: 24, gap: 10 }}>
          <Icon name="flask-outline" size={36} color={C.text2} />
          <Text style={{ fontSize: 16, fontWeight: '700' }}>No lab bookings yet</Text>
          <Btn title="Book a lab test" onPress={onBrowse} style={{ alignSelf: 'stretch' }} />
        </Card>
      )}
      {labBookings.map((b) => <LabBookingCard key={b.id} booking={b} />)}
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 640, maxHeight: '92%', alignSelf: 'center', backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center' },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white },
  chipOn: { backgroundColor: C.teal50, borderColor: C.primaryDark },
  input: { backgroundColor: C.highlight, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, height: 46, fontSize: 14, color: C.text },
  summary: { gap: 6, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.border },
  hint: { fontSize: 13, color: C.text2, lineHeight: 18 },
  technician: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: C.teal50 },
});

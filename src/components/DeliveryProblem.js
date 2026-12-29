import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Btn, Card, Icon, notify, SectionTitle, T, Text, TextInput } from '../ui';
import { C } from '../theme';
import { useApp } from '../store';
import { stageOf } from '../orderDetails.mjs';
import { callUrl } from '../prescriptionReading.mjs';

const timeOf = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const REFRESH_MS = 45_000; // without the Android app there is no push

/** On every tab: the rider could not hand over an order and waits for the customer. */
export function DeliveryProblemBanner() {
  const { orders, user, listOrders, setOrders } = useApp();
  const navigation = useNavigation();
  const running = Boolean(user) && orders.some((o) => { const stage = stageOf(o); return stage > 0 && stage < 5; });

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => {
      if (globalThis.document?.visibilityState === 'hidden') return;
      listOrders().then((latest) => { if (latest.length) setOrders(latest); }).catch(() => undefined);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [running, listOrders, setOrders]);

  const order = orders.find((o) => o.doorProblem && !o.doorProblem.answer);
  if (!order) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => navigation.navigate('OrderDetails', { orderId: order.id })} style={s.bar}>
      <Icon name="alert-circle-outline" size={18} color={C.white} />
      <Text style={s.barText}>Your rider needs you. Tap to answer.</Text>
      <Icon name="chevron-right" size={18} color={C.white} />
    </Pressable>
  );
}

/** The rider's reason, and what the customer can do: call, send where they are, choose another address, or say they are there. */
export function DeliveryProblemCard({ order, onChanged, renderAddresses }) {
  const { locateSpot, answerDelivery } = useApp();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [choosing, setChoosing] = useState(false);
  const problem = order.doorProblem;
  const riderCall = callUrl(order.rider?.phone);

  const answer = async (makePayload) => {
    setBusy(true);
    setError('');
    try {
      onChanged(await answerDelivery(order.id, { ...(await makePayload()), note }));
      setNote('');
      setChoosing(false);
      notify('The rider has been told', 'Please keep your phone near you.');
    } catch (err) {
      setError(err?.message || 'Your answer was not sent. Please try again or call the rider.');
    } finally {
      setBusy(false);
    }
  };
  const here = async () => {
    const { lat, lng } = await locateSpot().catch(() => { throw new Error('We could not get your location. Turn on location for this app, or choose an address.'); });
    return { latitude: lat, longitude: lng };
  };

  return (
    <Card style={{ backgroundColor: C.warnBg, borderColor: C.warn, borderWidth: 2, gap: 8 }}>
      <SectionTitle icon="alert-circle-outline" title={problem.answer ? 'The rider has your answer' : 'Your delivery needs you'} style={{ marginBottom: 0 }} />
      <Text style={{ fontSize: 15, fontWeight: '700' }}>{problem.text}</Text>
      <T style={{ fontSize: 13 }}>
        {problem.answer
          ? `You sent: ${problem.answer.text}. The rider will try again.`
          : `Your order is not cancelled. Please answer before ${timeOf(problem.returnAllowedAt)}, or the rider may take it back to the pharmacy.`}
      </T>
      {riderCall ? <Btn icon="phone" title="Call the rider" onPress={() => Linking.openURL(riderCall).catch(() => notify('Could not open', `Call ${order.rider.phone}`))} style={{ minHeight: 48 }} /> : null}
      <TextInput value={note} onChangeText={setNote} maxLength={300} accessibilityLabel="Note for the rider" placeholder="Note for the rider: gate, floor, landmark (optional)" placeholderTextColor={C.muted} style={s.input} />
      <Btn variant="secondary" icon="crosshairs-gps" disabled={busy} title={busy ? 'Please wait…' : 'Send my current location'} onPress={() => answer(here)} style={{ minHeight: 48 }} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn small variant="secondary" icon="map-marker-outline" disabled={busy} title="Another address" onPress={() => setChoosing(!choosing)} style={{ flex: 1, minHeight: 48 }} />
        <Btn small variant="secondary" icon="home" disabled={busy} title="I am at the address" onPress={() => answer(async () => ({}))} style={{ flex: 1, minHeight: 48 }} />
      </View>
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: C.errText, fontWeight: '600' }}>{error}</Text> : null}
      {choosing ? renderAddresses({ save: async (id, payload) => ({ order: await answerDelivery(id, { ...payload, note }) }), close: () => setChoosing(false) }) : null}
    </Card>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: C.errText },
  barText: { flex: 1, fontSize: 14, fontWeight: '800', color: C.white },
  input: { backgroundColor: C.white, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, minHeight: 46, fontSize: 14, color: C.text },
});

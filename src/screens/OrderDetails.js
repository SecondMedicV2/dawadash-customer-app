import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Btn, Card, fulfillmentLabels, Icon, notify, SectionTitle, Stepper, T, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { inrPaise } from '../apiClient';
import { C } from '../theme';
import { DeliveryProblemCard } from '../components/DeliveryProblem';
import { OrderChat } from '../components/OrderChat';
import { SkeletonCard } from '../components/NetworkAndSkeleton';
import { ProductThumb } from '../components/ProductThumb';
import { callUrl, whatsappChatUrl } from '../prescriptionReading.mjs';
import { cancelNote, canCancelOrder, headlineOf, milestoneTimes, showsOtp, stageOf, statusTone, when } from '../orderDetails.mjs';
import { formatBatchExpiry, formatCountdown, normalizeOrderStatus } from '../utils/trustHelpers.mjs';


function Milestone({ state, icon, title, sub, last }) {
  const done = state === 'done';
  const now = state === 'now';
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ alignItems: 'center' }}>
        <View style={[s.node, done && { backgroundColor: C.primaryDark }, now && { backgroundColor: C.warnBg, borderColor: C.warn, borderWidth: 2 }]}>
          <Icon name={done ? 'check' : icon} size={18} color={done ? C.white : now ? C.warnText : C.muted} />
        </View>
        {!last && <View style={[s.rail, done && { backgroundColor: C.primaryDark }]} />}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: done || now ? C.text : C.muted }}>{title}</Text>
          {now && <Badge text="Active" tone="warn" />}
          {state === 'next' && <Text style={{ fontSize: 12, color: C.muted, fontWeight: '600' }}>Up next</Text>}
        </View>
        {sub ? <Text style={{ fontSize: 12, color: done || now ? C.text2 : C.muted, marginTop: 2 }}>{sub}</Text> : null}
      </View>
    </View>
  );
}

function LiveTrackingPanel({ order, fetchOrderTracking }) {
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadTracking = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchOrderTracking(order.id);
      setTracking(data);
      setError(null);
    } catch (err) {
      setError(err?.message || 'Unable to fetch live location.');
    } finally {
      setLoading(false);
    }
  }, [fetchOrderTracking, order.id]);

  // Subscribe to private Realtime channel order:{id} for instant milestone & rider GPS broadcasts
  const { subscribeOrderStatus } = useApp();
  useEffect(() => {
    void loadTracking();
    const unsub = subscribeOrderStatus(
      order.id,
      () => { void loadTracking(); },
      (locPayload) => {
        if (Number.isFinite(Number(locPayload?.latitude)) && Number.isFinite(Number(locPayload?.longitude))) {
          setTracking((prev) => ({
            ...(prev || {}),
            trackingActive: true,
            latestLocation: {
              latitude: Number(locPayload.latitude),
              longitude: Number(locPayload.longitude),
              capturedAt: locPayload.capturedAt || new Date().toISOString(),
              accuracyMeters: locPayload.accuracyMeters ?? null,
              ageSeconds: 0,
              isStale: false,
            },
          }));
        }
      },
    );
    const timer = setInterval(() => { void loadTracking(); }, 25000);
    return () => {
      unsub();
      clearInterval(timer);
    };
  }, [loadTracking, order.id, subscribeOrderStatus]);

  const loc = tracking?.latestLocation;
  const googleMapsUrl = loc
    ? `https://www.google.com/maps/search/?api=1&query=${loc.latitude},${loc.longitude}`
    : null;
  const googleMapsApiKey = (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY) || '';
  const googleMapsEmbed = loc
    ? (googleMapsApiKey && !googleMapsApiKey.includes('PLACEHOLDER')
        ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(googleMapsApiKey)}&q=${loc.latitude},${loc.longitude}&zoom=16`
        : `https://maps.google.com/maps?q=${loc.latitude},${loc.longitude}&z=16&output=embed`)
    : null;

  const callPhone = (phone, label) => {
    const clean = String(phone || '').replace(/\s+/g, '');
    if (!clean) {
      notify(label, 'Phone contact unavailable.');
      return;
    }
    Linking.openURL(`tel:${clean}`).catch(() => notify(label, clean));
  };

  return (
    <Card>
      <SectionTitle
        icon="map-marker-path"
        title="Live delivery tracking"
        right={<Btn small variant="soft" title={loading ? 'Refreshing…' : 'Refresh GPS'} icon="crosshairs-gps" onPress={loadTracking} />}
      />
      {tracking?.rider ? (
        <Text style={{ fontSize: 13, fontWeight: '700', marginBottom: 4 }}>
          {tracking.rider.fullName} · {tracking.rider.vehicleType} ({tracking.rider.vehicleNumber})
        </Text>
      ) : null}
      {error ? <Text style={{ fontSize: 12, color: C.errText, marginBottom: 6 }}>{error}</Text> : null}
      {loc ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <Badge
              text={loc.isStale ? `Stale GPS (${loc.ageSeconds}s old)` : `Live GPS (${loc.ageSeconds}s ago)`}
              tone={loc.isStale ? 'warn' : 'ok'}
              icon={loc.isStale ? 'alert-outline' : 'crosshairs-gps'}
            />
            <Text style={{ fontSize: 12, color: C.text2 }}>
              Updated {new Date(loc.capturedAt).toLocaleTimeString()}
              {loc.accuracyMeters !== null ? ` · ±${Math.round(loc.accuracyMeters)}m` : ''}
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: C.text2 }}>
            Rider's live position is on the map · Refreshes every 20s
          </Text>
          {Platform.OS === 'web' && googleMapsEmbed ? (
            <View style={{ height: 190, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: C.border }}>
              {React.createElement('iframe', {
                title: `Google Maps rider location for ${order.orderNumber}`,
                src: googleMapsEmbed,
                style: { width: '100%', height: '100%', border: '0' },
                loading: 'lazy',
              })}
            </View>
          ) : null}
          {googleMapsUrl ? (
            <Btn small variant="secondary" title="Open in Google Maps" icon="open-in-new" onPress={() => Linking.openURL(googleMapsUrl).catch(() => notify('Live tracking', "Rider's live position is on the map."))} />
          ) : null}
        </View>
      ) : (
        <View style={{ padding: 10, borderRadius: 10, backgroundColor: C.well }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: C.text2 }}>
            Waiting for delivery partner GPS permission or coordinate fix.
          </Text>
          <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
            No synthetic or fixed coordinates are displayed when GPS is unavailable.
          </Text>
        </View>
      )}
      <Text style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>
        {tracking?.etaMinutes ? `Estimated arrival: ${tracking.etaMinutes} min` : 'Live status updates as your order moves.'}
      </Text>
      {(tracking?.retailerLocation?.phone || tracking?.rider?.phone) ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {tracking?.retailerLocation?.phone ? (
            <Btn small variant="soft" title="Call Pharmacy" icon="phone" onPress={() => callPhone(tracking.retailerLocation.phone, 'Pharmacy')} style={{ flex: 1 }} />
          ) : null}
          {tracking?.rider?.phone ? (
            <Btn small variant="soft" title="Call Rider" icon="phone-in-talk" onPress={() => callPhone(tracking.rider.phone, 'Delivery Partner')} style={{ flex: 1 }} />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const ISSUE_CATEGORIES = [
  ['DELAY', 'Delay'],
  ['WRONG_ITEM', 'Wrong item'],
  ['QUALITY', 'Quality'],
  ['BILLING', 'Billing'],
  ['OTHER', 'Other'],
];

function SubstitutionProposalCard({ orderId, proposal, onRespond, busy, highlighted }) {
  const { t } = useTranslation();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isPendingCustomer = proposal.status === 'PENDING_CUSTOMER_APPROVAL';
  const isPendingPharm = proposal.status === 'PENDING_PHARMACIST_REVIEW';
  const remaining = isPendingCustomer || isPendingPharm ? formatCountdown(proposal.expiresAt, nowMs) : null;
  const expired = (isPendingCustomer || isPendingPharm) && !remaining;

  useEffect(() => {
    if (!isPendingCustomer && !isPendingPharm) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isPendingCustomer, isPendingPharm]);

  const delta = Number(proposal.priceDeltaPaise || 0);
  const deltaText = delta === 0
    ? 'Same price (₹0)'
    : delta < 0
      ? `Save ${inrPaise(Math.abs(delta))}`
      : `+${inrPaise(delta)}`;

  return (
    <Card style={[{ borderColor: C.warn, borderWidth: highlighted ? 2 : 1.5, backgroundColor: C.warnBg }, { gap: 10 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="swap-horizontal-bold" size={20} color={C.warnText} />
          <Text style={{ fontSize: 15, fontWeight: '800', color: C.text }}>{t('subProposalTitle')}</Text>
        </View>
        {proposal.pharmacistApproved ? (
          <Badge text={t('subPharmacistReviewed')} tone="ok" icon="check-decagram" />
        ) : isPendingPharm ? (
          <Badge text={t('subAwaitingPharmacist')} tone="warn" />
        ) : null}
      </View>

      {remaining ? (
        <Text style={{ fontSize: 12, fontWeight: '700', color: C.warnText }}>
          {t('subTimeLeft', { time: remaining })}
        </Text>
      ) : expired ? (
        <Text style={{ fontSize: 12, fontWeight: '700', color: C.errText }}>{t('subExpired')}</Text>
      ) : (
        <Badge text={proposal.status.replaceAll('_', ' ')} tone={proposal.status === 'ACCEPTED' ? 'ok' : 'soft'} />
      )}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={s.subCol}>
          <Text style={s.subLbl}>{t('subOriginal')}</Text>
          <Text style={s.subName}>{proposal.originalItemName}</Text>
          {proposal.originalBrand ? <Text style={s.subMeta}>{proposal.originalBrand}</Text> : null}
          {proposal.originalSaltComposition ? <Text style={s.subMeta}>{proposal.originalSaltComposition}</Text> : null}
          <Text style={s.subMeta}>
            {[proposal.originalStrength, proposal.originalDosageForm, proposal.originalPackSize].filter(Boolean).join(' · ')}
          </Text>
          <Text style={s.subPrice}>{inrPaise(proposal.originalTotalPaise)}</Text>
        </View>
        <View style={[s.subCol, { borderColor: C.primary }]}>
          <Text style={[s.subLbl, { color: C.primaryDark }]}>{t('subSuggested')}</Text>
          <Text style={s.subName}>{proposal.substituteItemName}</Text>
          {proposal.substituteBrand ? <Text style={s.subMeta}>{proposal.substituteBrand}</Text> : null}
          {proposal.substituteSaltComposition ? <Text style={s.subMeta}>{proposal.substituteSaltComposition}</Text> : null}
          <Text style={s.subMeta}>
            {[proposal.substituteStrength, proposal.substituteDosageForm, proposal.substitutePackSize].filter(Boolean).join(' · ')}
          </Text>
          <Text style={[s.subPrice, { color: C.primaryDark }]}>{inrPaise(proposal.substituteTotalPaise)}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: C.text2 }}>{t('subPriceDiff')}</Text>
        <Text style={{ fontSize: 14, fontWeight: '800', color: delta <= 0 ? C.deep : C.text }}>{deltaText}</Text>
      </View>

      <Text style={{ fontSize: 12, color: C.text2, lineHeight: 17 }}>{t('subDisclaimer')}</Text>

      {isPendingCustomer && !expired && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn
            title={t('subKeepOriginal')}
            variant="secondary"
            disabled={busy}
            accessibilityLabel={t('subKeepOriginal')}
            onPress={() => onRespond(orderId, proposal.id, 'PARTIAL_FULFILLMENT')}
            style={{ flex: 1, minHeight: 48 }}
          />
          <Btn
            title={t('subAccept')}
            disabled={busy}
            accessibilityLabel={t('subAccept')}
            onPress={() => onRespond(orderId, proposal.id, 'ACCEPT_SUBSTITUTE')}
            style={{ flex: 1, minHeight: 48 }}
          />
        </View>
      )}
    </Card>
  );
}


const addressText = (a) => [a?.addressLine, a?.locality, a?.city, a?.pincode].filter(Boolean).join(', ');

function BillRow({ label, value, strong }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
      <Text style={{ fontSize: strong ? 15 : 13, fontWeight: strong ? '800' : '500', color: strong ? C.text : C.text2 }}>{label}</Text>
      <Text style={{ fontSize: strong ? 15 : 13, fontWeight: strong ? '800' : '600' }}>{value}</Text>
    </View>
  );
}

/** Quantities and removals. The server works out the new total before anything is saved. */
function ItemEditor({ order, changeOrder, onDone, onClose }) {
  const lines = (order.items || []).filter((l) => l.isAvailable !== false);
  const [qty, setQty] = useState({});
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const changed = lines.filter((l) => qty[l.id] !== undefined && qty[l.id] !== l.quantity).map((l) => ({ orderItemId: l.id, quantity: qty[l.id] }));

  const set = (line, n) => {
    setQuote(null);
    setError('');
    setQty((prev) => ({ ...prev, [line.id]: Math.max(0, Math.min(99, n)) }));
  };
  const run = async (save) => {
    setBusy(true);
    setError('');
    try {
      const res = await changeOrder(order.id, { items: changed, ...(save ? { expectedTotalPaise: quote.totalPaise } : { preview: true }) });
      if (save) onDone(res.order, 'Your order is updated', `New total: ${inrPaise(res.order.totalPaise)}. The pharmacy has been told.`);
      else setQuote(res.change);
    } catch (err) {
      setQuote(null);
      setError(err?.message || 'Could not change the order. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.editor}>
      {lines.map((line) => {
        const n = qty[line.id] ?? line.quantity;
        return (
          <View key={line.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '700' }}>{line.medicineName || line.name}</Text>
              <Text style={{ fontSize: 12, color: n === 0 ? C.errText : C.text2 }}>{n === 0 ? 'Will be removed' : `${inrPaise(line.unitPricePaise)} each`}</Text>
            </View>
            <Stepper qty={n} onChange={(next) => set(line, next)} />
          </View>
        );
      })}
      <T style={{ fontSize: 12 }}>Set to 0 to remove an item.</T>
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: C.errText, marginTop: 6 }}>{error}</Text> : null}
      {quote ? (
        <View style={{ marginTop: 6 }}>
          <BillRow label="Delivery fee" value={quote.deliveryFeePaise ? inrPaise(quote.deliveryFeePaise) : 'Free'} />
          <BillRow strong label={`New total (was ${inrPaise(quote.previousTotalPaise)})`} value={inrPaise(quote.totalPaise)} />
          {quote.needsNewApproval ? <T style={{ fontSize: 12, marginTop: 6 }}>The pharmacist will check your prescription again for the higher quantity.</T> : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn small variant="soft" title="Keep as is" disabled={busy} onPress={onClose} style={{ flex: 1 }} />
        <Btn small disabled={busy || !changed.length} title={busy ? 'Please wait…' : quote ? 'Confirm change' : 'See new total'} onPress={() => run(Boolean(quote))} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function AddressPicker({ order, addresses, changeOrder, onDone, onClose }) {
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await changeOrder(order.id, { addressId: picked });
      onDone(res.order, 'Delivery address changed', addressText(res.order.deliveryAddress));
    } catch (err) {
      setError(err?.message || 'Could not change the address. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={s.editor}>
      {addresses.map((addr) => (
        <Pressable key={addr.id} accessibilityRole="radio" accessibilityState={{ checked: picked === addr.id }} onPress={() => { setPicked(addr.id); setError(''); }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
          <Icon name={picked === addr.id ? 'radiobox-marked' : 'radiobox-blank'} size={20} color={picked === addr.id ? C.primaryDark : C.muted} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '700' }}>{addr.label || 'Address'}</Text>
            <Text style={{ fontSize: 12, color: C.text2 }}>{addressText(addr)}</Text>
          </View>
        </Pressable>
      ))}
      <T style={{ fontSize: 12 }}>{addresses.length ? 'To use a new address, first save it in Cart or Profile.' : 'You have no saved address. Save one in Cart or Profile first.'}</T>
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: C.errText, marginTop: 6 }}>{error}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn small variant="soft" title="Keep as is" disabled={busy} onPress={onClose} style={{ flex: 1 }} />
        <Btn small title={busy ? 'Please wait…' : 'Use this address'} disabled={busy || !picked} onPress={save} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function CancelConfirm({ order, busy, onCancel, onClose }) {
  return (
    <View style={s.editor}>
      <Text style={{ fontSize: 14, fontWeight: '700' }}>Cancel this order?</Text>
      <T style={{ fontSize: 12, marginTop: 2 }}>{cancelNote(order)}</T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn small variant="soft" title="Keep order" disabled={busy} onPress={onClose} style={{ flex: 1 }} />
        <Btn small variant="danger" title={busy ? 'Cancelling…' : 'Yes, cancel it'} disabled={busy} onPress={onCancel} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function ChangeOrderCard({ order, addresses, changeOrder, onChanged, onCancel, busy }) {
  const [open, setOpen] = useState(null); // null | 'items' | 'address' | 'cancel'
  const can = order.canChange || {};
  const canCancel = canCancelOrder(order);
  const close = () => setOpen(null);
  const done = (next, title, text) => { close(); onChanged(next); notify(title, text); };
  if (!can.items && !can.address && !canCancel) {
    return (
      <Card>
        <SectionTitle icon="lock-outline" title="This order can no longer be changed" style={{ marginBottom: 4 }} />
        <T style={{ fontSize: 13 }}>It is already packed or on its way. Please call the pharmacy if something is wrong.</T>
      </Card>
    );
  }
  return (
    <Card>
      <SectionTitle icon="pencil-outline" title="Change this order" style={{ marginBottom: 4 }} />
      <T style={{ fontSize: 13, marginBottom: 10 }}>
        {can.items
          ? 'You can change items until the pharmacy packs them, and the address until the rider picks up.'
          : !can.address
            ? 'It is packed or on its way. You can still cancel it, or call the pharmacy if something is wrong.'
          : order.paymentMode === 'online_prepaid' && ['store_assigned', 'store_accepted', 'preparing'].includes(String(order.status).toLowerCase())
            ? 'This order is paid online. To change its items, please call the pharmacy.'
            : 'The items are packed and billed. You can still change the address until the rider picks up.'}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {can.items ? <Btn small variant={open === 'items' ? 'primary' : 'secondary'} title="Change items" icon="playlist-edit" onPress={() => setOpen(open === 'items' ? null : 'items')} /> : null}
        {can.address ? <Btn small variant={open === 'address' ? 'primary' : 'secondary'} title="Change address" icon="map-marker-outline" onPress={() => setOpen(open === 'address' ? null : 'address')} /> : null}
        {canCancel ? <Btn small variant="danger" title="Cancel order" icon="close-circle-outline" onPress={() => setOpen(open === 'cancel' ? null : 'cancel')} /> : null}
      </View>
      {open === 'items' && can.items ? <ItemEditor order={order} changeOrder={changeOrder} onDone={done} onClose={close} /> : null}
      {open === 'address' && can.address ? <AddressPicker order={order} addresses={addresses} changeOrder={changeOrder} onDone={done} onClose={close} /> : null}
      {open === 'cancel' && canCancel ? <CancelConfirm order={order} busy={busy} onCancel={onCancel} onClose={close} /> : null}
    </Card>
  );
}

export function OrderDetailsScreen({ navigation, route }) {
  const {
    user, orders, addresses, setOrders, fetchOrder, changeOrder, retryOrderPayment, cancelCustomerOrder, initiateRazorpayOrder,
    fetchOrderTracking, submitOrderReview, submitOrderComplaint, respondToSubstitution, subscribeOrderStatus, fetchOrderChat,
  } = useApp();
  const { t } = useTranslation();
  const orderId = route.params?.orderId;
  const highlightProposalId = route.params?.highlightProposalId || null;
  const listed = orders.find((o) => o.id === orderId);
  const [detail, setDetail] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [chat, setChat] = useState(null); // { open, unread }
  const [chatOpen, setChatOpen] = useState(false);
  const openChatParam = route.params?.openChat;
  const [seenChatParam, setSeenChatParam] = useState(null);
  if (openChatParam && openChatParam !== seenChatParam) { // a tapped notification opens the chat
    setSeenChatParam(openChatParam);
    setChatOpen(true);
  }
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueCategory, setIssueCategory] = useState('DELAY');
  const [issueText, setIssueText] = useState('');

  const show = useCallback((next) => {
    if (!next) return;
    setDetail(next);
    setOrders((prev) => prev.map((o) => (o.id === next.id ? { ...o, ...next } : o)));
  }, [setOrders]);

  const latestPeek = useRef(0);
  const peekChat = useCallback((triesLeft = 3) => {
    const mine = ++latestPeek.current; // an older, slower answer never replaces a newer one
    fetchOrderChat(orderId, { peek: true })
      .then((next) => { if (mine === latestPeek.current) setChat(next); })
      .catch(() => { if (triesLeft > 0) setTimeout(() => { if (mine === latestPeek.current) peekChat(triesLeft - 1); }, 2000); });
  }, [fetchOrderChat, orderId]);
  useEffect(() => () => { latestPeek.current = -1; }, []);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      peekChat();
      show(await fetchOrder(orderId));
      setLoadError('');
    } catch (err) {
      setLoadError(err?.message || 'Could not load this order.');
    } finally {
      setRefreshing(false);
    }
  }, [fetchOrder, orderId, peekChat, show]);

  useEffect(() => {
    if (!user || !orderId) return undefined;
    void load();
    const unsubscribe = subscribeOrderStatus?.(orderId, () => { void load(); });
    const timer = setInterval(() => { void load(); }, 30000); // in case the live channel is down
    return () => { unsubscribe?.(); clearInterval(timer); };
  }, [load, orderId, subscribeOrderStatus, user]);

  const handleRespondSubstitution = async (orderId, proposalId, decision) => {
    setBusyOrderId(orderId);
    try {
      await respondToSubstitution(orderId, proposalId, decision);
      notify(
        decision === 'ACCEPT_SUBSTITUTE' ? 'Change accepted' : 'Original kept',
        decision === 'ACCEPT_SUBSTITUTE'
          ? 'Your order has been updated with the suggested equivalent.'
          : 'The unavailable item was removed from your order.',
      );
      await load();
    } catch (err) {
      notify('Could not save your choice', err?.message || 'Please refresh and try again.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRetryPayment = async (order) => {
    setBusyOrderId(order.id);
    try {
      await retryOrderPayment(order.id);
      await initiateRazorpayOrder(order.id);
      await load();
    } catch (err) {
      notify('Payment retry', err?.message || 'Unable to restart payment.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSubmitReview = async (orderId, payload) => {
    setBusyOrderId(orderId);
    try {
      await submitOrderReview(orderId, payload);
      notify('Thank you!', 'Your rating was recorded.');
      await load();
    } catch (err) {
      notify('Review failed', err?.message || 'Unable to submit review.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSubmitComplaint = async (orderId, payload) => {
    setBusyOrderId(orderId);
    try {
      await submitOrderComplaint(orderId, payload);
      notify('Support ticket opened', 'The pharmacy team has been notified.');
      await load();
      return true;
    } catch (err) {
      notify('Issue failed', err?.message || 'Unable to submit issue.');
      return false;
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCancel = async () => {
    setBusyOrderId(orderId);
    try {
      await cancelCustomerOrder(orderId, 'Cancelled by customer');
      await load();
    } catch (err) {
      notify('Cancellation failed', err?.message || 'Order cannot be cancelled at this stage.');
      await load();
    } finally {
      setBusyOrderId(null);
    }
  };

  const order = detail || listed;
  if (!order) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
        {user && !loadError ? <SkeletonCard /> : (
          <Card>
            <T style={{ marginBottom: 12 }}>{loadError || t('signInOrdersSub')}</T>
            {user ? <Btn title={t('retry')} icon="refresh" onPress={load} /> : <Btn title={t('login')} icon="login" onPress={() => navigation.navigate('Login')} />}
          </Card>
        )}
      </ScrollView>
    );
  }

  const status = normalizeOrderStatus(order.status);
  const stage = stageOf(order);
  const busy = busyOrderId === order.id;
  const pickup = order.fulfillmentMode === 'counter_pickup';
  const store = { ...(order.retailer || {}), ...(order.store || {}) };
  const call = callUrl(store.phone);
  const whatsapp = whatsappChatUrl(store.phone, `Hello ${store.pharmacyName || ''}, this is about my order ${order.orderNumber}.`);
  const riderCall = ['rider_assigned', 'picked_up', 'out_for_delivery'].includes(status) ? callUrl(order.rider?.phone) : null;
  const open = (url, phone) => Linking.openURL(url).catch(() => notify('Could not open', phone ? `Call ${phone}` : 'Please try again.'));
  const canRetry = order.paymentMode === 'online_prepaid' && ['payment_failed', 'payment_pending'].includes(status);
  const times = milestoneTimes(order);
  const itemsPaise = Number(order.subtotalPaise || 0) + Number(order.gstPaise || 0);
  const paid = ['PAID', 'COLLECTED'].includes(order.paymentStatus);
  const steps = [
    ['file-check-outline', 'Order placed', `Sent to ${store.pharmacyName || 'the pharmacy'}`],
    ['package-variant-closed', 'Checked and packed', order.prescriptionRequired
      ? (order.prescriptionApproved ? 'Prescription approved by the pharmacist' : 'The pharmacist is checking your prescription') : 'The pharmacy is packing your order'],
    pickup ? ['storefront-outline', 'Ready at counter', 'Collect it from the pharmacy'] : ['moped-outline', 'Out for delivery', order.storeDelivers ? 'The pharmacy brings it to you' : order.rider?.fullName ? `Rider: ${order.rider.fullName}` : 'A rider will be assigned'],
    ['check-decagram-outline', pickup ? 'Collected' : 'Delivered', order.paymentMode === 'cash_on_delivery' ? 'Pay in cash' : 'Paid online'],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={C.primary} />}>
        {loadError ? (
          <Card style={{ backgroundColor: C.warnBg }}>
            <T>These details may be out of date. {loadError}</T>
            <Btn small variant="secondary" title={t('retry')} icon="refresh" onPress={load} style={{ marginTop: 8 }} />
          </Card>
        ) : null}

        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Badge text={status.replaceAll('_', ' ')} tone={statusTone(order.status)} icon="clock-outline" />
            {fulfillmentLabels[order.fulfillmentMode] ? <Badge text={fulfillmentLabels[order.fulfillmentMode]} tone="soft" /> : null}
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', marginTop: 10 }}>{headlineOf(order)}</Text>
          <T style={{ fontSize: 13, marginTop: 4 }}>{order.orderNumber}</T>
          <T style={{ fontSize: 13 }}>Placed {when(order.createdAt)}</T>
          {showsOtp(order) ? (
            <View style={s.otp}>
              <Text style={{ flex: 1, fontSize: 13, color: C.text2, fontWeight: '600' }}>{pickup ? 'Share this OTP at the counter' : order.storeDelivers ? 'Share this OTP with the pharmacy at your door' : 'Share this OTP with the rider at your door'}</Text>
              <Badge text={`OTP ${order.deliveryOtp}`} tone="mint" />
            </View>
          ) : null}
          {stage < 0 && order.rejectionReason ? <Text style={{ fontSize: 13, color: C.errText, marginTop: 8 }}>Reason: {order.rejectionReason}</Text> : null}
          {canRetry ? <Btn small disabled={busy} title={busy ? 'Updating…' : 'Retry payment'} icon="refresh" onPress={() => handleRetryPayment(order)} style={{ marginTop: 10 }} /> : null}
        </Card>

        {order.doorProblem ? (
          <DeliveryProblemCard order={order} onChanged={show} renderAddresses={({ save, close }) => (
            <AddressPicker order={order} addresses={addresses} changeOrder={save} onClose={close}
              onDone={(next) => { close(); show(next); notify('The rider has been told', 'Please keep your phone near you.'); }} />
          )} />
        ) : null}

        <Card>
          <SectionTitle icon="storefront-outline" title={store.pharmacyName || 'Pharmacy'} />
          {store.phone ? <T style={{ fontSize: 13, marginBottom: 10 }}>Phone: {store.phone}</T> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {call ? <Btn small title="Call pharmacy" icon="phone" onPress={() => open(call, store.phone)} /> : null}
            {whatsapp ? <Btn small variant="secondary" title="WhatsApp" icon="whatsapp" onPress={() => open(whatsapp, store.phone)} /> : null}
            {chat?.open ? <Btn small variant={chat.unread ? 'primary' : 'secondary'} title={chat.unread ? `Chat (${chat.unread} new)` : 'Chat'} icon="message-text-outline" onPress={() => setChatOpen(true)} /> : null}
            {riderCall ? <Btn small variant="secondary" title="Call rider" icon="phone-in-talk" onPress={() => open(riderCall, order.rider.phone)} /> : null}
          </View>
        </Card>

        {(order.substitutions || []).map((prop) => (
          <SubstitutionProposalCard key={prop.id} orderId={order.id} proposal={prop} busy={busy} highlighted={highlightProposalId === prop.id} onRespond={handleRespondSubstitution} />
        ))}

        {detail && stage > 0 && stage < 5 ? (
          <ChangeOrderCard order={order} addresses={addresses} changeOrder={changeOrder} onChanged={show} onCancel={handleCancel} busy={busy} />
        ) : null}

        {!pickup && !order.storeDelivers && ['rider_assigned', 'picked_up', 'out_for_delivery'].includes(status) ? <LiveTrackingPanel order={order} fetchOrderTracking={fetchOrderTracking} /> : null}

        {stage > 0 ? (
          <Card>
            <SectionTitle icon="clipboard-check-outline" title="Order progress" right={<Badge text={stage > 4 ? 'Completed' : `Step ${stage} of 4`} tone="mint" />} />
            {steps.map(([icon, title, sub], i) => (
              <Milestone key={title} icon={icon} title={title} sub={[sub, when(times[i])].filter(Boolean).join(' · ')} last={i === steps.length - 1}
                state={i < stage - 1 ? 'done' : i === stage - 1 ? 'now' : 'next'} />
            ))}
          </Card>
        ) : null}

        <Card>
          <SectionTitle icon="pill" title={`Items (${(order.items || []).filter((l) => l.isAvailable !== false).length})`} />
          {order.customerChange?.text ? <T style={{ fontSize: 12, marginBottom: 4 }}>You changed: {order.customerChange.text}</T> : null}
          {(order.items || []).map((line, index) => {
            const gone = line.isAvailable === false;
            const batch = gone ? null : formatBatchExpiry(line.batchNumber, line.expiryDate);
            return (
              <View key={line.id || index} style={[s.item, { gap: 10 }, gone && { opacity: 0.6 }]}>
                <ProductThumb item={line} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600' }}>{line.medicineName || line.name}</Text>
                  <Text style={{ fontSize: 12, color: C.text2 }}>
                    {gone ? (line.rejectionReason || 'Not available') : [`Qty ${line.quantity}`, line.packSize, line.unitPricePaise ? `${inrPaise(line.unitPricePaise)} each` : null].filter(Boolean).join(' · ')}
                  </Text>
                  {batch ? <Text style={{ fontSize: 12, color: C.primaryDark, fontWeight: '600', marginTop: 2 }}>{batch}</Text> : null}
                </View>
                <Text style={[{ fontSize: 14, fontWeight: '700' }, gone && { textDecorationLine: 'line-through' }]}>{inrPaise(line.lineTotalPaise)}</Text>
              </View>
            );
          })}
          {itemsPaise > 0 ? <BillRow label="Items (incl. GST)" value={inrPaise(itemsPaise)} /> : null}
          {pickup || order.deliveryFeePaise === undefined ? null : <BillRow label="Delivery fee" value={order.deliveryFeePaise ? inrPaise(order.deliveryFeePaise) : 'Free'} />}
          <BillRow strong label="Total" value={inrPaise(order.totalPaise)} />
          <BillRow label={order.paymentMode === 'cash_on_delivery' ? 'Cash on delivery' : 'Paid online'} value={paid ? 'Paid' : order.paymentStatus === 'FAILED' ? 'Payment failed' : 'Not paid yet'} />
        </Card>

        {order.deliveryAddress ? (
          <Card>
            <SectionTitle icon={pickup ? 'storefront-outline' : 'map-marker-outline'} title={pickup ? 'Collect from' : 'Delivery address'} style={{ marginBottom: 4 }} />
            <T>{pickup ? [store.pharmacyName, store.locality].filter(Boolean).join(', ') : addressText(order.deliveryAddress)}</T>
          </Card>
        ) : null}

      {(['refund_pending', 'refunded'].includes(status)) && (
        <Card>
          <SectionTitle
            icon="cash-refund"
            title={status === 'refunded' ? 'Refund completed' : 'Refund initiated'}
            right={<Badge text={status === 'refunded' ? 'REFUNDED' : 'PENDING'} tone={status === 'refunded' ? 'ok' : 'warn'} />}
          />
          <T style={{ fontSize: 12 }}>
            {order.payment?.refundReference
              ? `Gateway reference: ${order.payment.refundReference}`
              : 'Refund request logged with payment operations.'}
          </T>
        </Card>
      )}

      {['delivered', 'completed'].includes(status) && (
        <Card>
          <SectionTitle icon="star-outline" title="Rate your order" right={order.review ? <Badge text={`${order.review.rating}/5`} tone="ok" /> : null} />
          {order.review ? (
            <View>
              <Text style={{ fontWeight: '700', color: C.primaryDark }}>{'★'.repeat(order.review.rating)}{'☆'.repeat(5 - order.review.rating)}</Text>
              {order.review.comment ? <T style={{ marginTop: 4, fontSize: 13 }}>{order.review.comment}</T> : null}
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable
                    key={n}
                    onPress={() => setRating(n)}
                    accessibilityRole="button"
                    accessibilityLabel={`Rate ${n} stars`}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: rating >= n ? C.primary : C.border,
                      backgroundColor: rating >= n ? C.mint : C.white,
                    }}
                  >
                    <Text style={{ fontWeight: '700', color: rating >= n ? C.primaryDark : C.text2 }}>{n}★</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput value={comment} onChangeText={setComment} placeholder="Share feedback about delivery or medicines (optional)" />
              <Btn
                small
                disabled={busy}
                title={busy ? 'Submitting…' : 'Submit review'}
                icon="check"
                onPress={() => handleSubmitReview(order.id, { rating, comment })}
              />
            </View>
          )}
        </Card>
      )}

      {status !== 'payment_pending' && (
        <Card>
          <SectionTitle
            icon="lifebuoy"
            title="Support & issues"
            right={
              <Btn
                small
                variant="soft"
                title={issueOpen ? 'Close' : 'Report issue'}
                onPress={() => setIssueOpen((v) => !v)}
              />
            }
          />
          {Array.isArray(order.complaints) && order.complaints.length > 0 && (
            <View style={{ gap: 6, marginBottom: issueOpen ? 10 : 0 }}>
              {order.complaints.map((c) => (
                <View key={c.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700' }}>{c.category.replaceAll('_', ' ')}</Text>
                    <Text style={{ fontSize: 12, color: C.text2 }}>{c.description}</Text>
                  </View>
                  <Badge text={c.status} tone={c.status === 'RESOLVED' ? 'ok' : 'warn'} />
                </View>
              ))}
            </View>
          )}
          {issueOpen && (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {ISSUE_CATEGORIES.map(([code, label]) => (
                  <Pressable
                    key={code}
                    onPress={() => setIssueCategory(code)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: issueCategory === code ? C.primary : C.border,
                      backgroundColor: issueCategory === code ? C.mint : C.white,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: issueCategory === code ? C.primaryDark : C.text2 }}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                value={issueText}
                onChangeText={setIssueText}
                placeholder="Describe what went wrong (min 5 characters)"
              />
              <Btn
                small
                disabled={busy || issueText.trim().length < 5}
                title={busy ? 'Sending…' : 'Submit issue'}
                icon="send-outline"
                onPress={async () => {
                  const ok = await handleSubmitComplaint(order.id, { category: issueCategory, description: issueText.trim() });
                  if (ok) {
                    setIssueText('');
                    setIssueOpen(false);
                  }
                }}
              />
            </View>
          )}
        </Card>
      )}
      </ScrollView>
      <OrderChat visible={chatOpen} order={order} storeName={store.pharmacyName} refreshKey={detail}
        onClose={() => { setChatOpen(false); setChat((prev) => (prev ? { ...prev, unread: 0 } : prev)); }} />
    </View>
  );
}

const s = StyleSheet.create({
  node: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.input, alignItems: 'center', justifyContent: 'center' },
  rail: { width: 2, flex: 1, minHeight: 18, backgroundColor: C.border, marginVertical: 2 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: C.well },
  otp: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: C.highlight },
  editor: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: C.border },
  subCol: { flex: 1, backgroundColor: C.white, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: C.border, gap: 3 },
  subLbl: { fontSize: 12, fontWeight: '700', color: C.muted },
  subName: { fontSize: 14, fontWeight: '700', color: C.text },
  subMeta: { fontSize: 12, color: C.text2 },
  subPrice: { fontSize: 15, fontWeight: '800', color: C.text, marginTop: 4 },
});

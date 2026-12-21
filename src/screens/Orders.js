import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Btn, Card, fulfillmentLabels, Icon, notify, SectionTitle, T, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { inrPaise } from '../apiClient';
import { C, BRAND } from '../theme';
import { Header } from './Catalog';
import { AskPharmacistModal } from '../components/AskPharmacistModal';
import { OfflineBanner, SkeletonCard } from '../components/NetworkAndSkeleton';
import { ProductThumb } from '../components/ProductThumb';
import { formatBatchExpiry, formatCountdown, normalizeOrderStatus } from '../utils/trustHelpers.mjs';

function stageOf(order) {
  const status = normalizeOrderStatus(order.status);
  if (['rejected', 'cancelled', 'payment_failed', 'delivery_failed', 'refund_pending', 'refunded', 'returned'].includes(status)) return -1;
  if (['order_placed', 'submitted', 'review_pending', 'store_assignment_pending', 'payment_confirmed', 'payment_pending'].includes(status)) return 1;
  if (['accepted', 'store_assigned', 'store_accepted', 'hold_manual_dispatch', 'preparing', 'ready_for_handoff', 'rider_assignment_pending', 'rider_assigned'].includes(status)) return 2;
  if (['picked_up', 'out_for_delivery'].includes(status)) return 3;
  if (['delivered', 'completed'].includes(status)) return 5;
  return 1;
}

const statusTone = (status) => {
  const st = normalizeOrderStatus(status);
  if (['delivered', 'completed'].includes(st)) return 'ok';
  if (['rejected', 'cancelled', 'payment_failed', 'delivery_failed', 'returned'].includes(st)) return 'err';
  if (['accepted', 'store_accepted', 'preparing', 'ready_for_handoff', 'rider_assigned', 'picked_up', 'out_for_delivery'].includes(st)) return 'mint';
  return 'warn';
};

const timeAgo = (iso) => {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours} hr${hours > 1 ? 's' : ''} ago` : new Date(iso).toLocaleDateString();
};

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

// The handover OTP is needed until the medicines are handed over (rider at the door or counter pickup);
// once the order is finished it is hidden.
const OTP_HIDDEN_STATUSES = ['delivered', 'rejected', 'partially_delivered', 'cancelled', 'returned', 'refunded', 'refund_pending', 'delivery_failed', 'payment_failed'];

function OrderCard({ order, onCancel, onRetryPayment, fetchOrderTracking, onSubmitReview, onSubmitComplaint, onRespondSubstitution, onAskPharmacist, highlightProposalId, busyOrderId }) {
  const { t } = useTranslation();
  const stage = stageOf(order);
  const normStatus = normalizeOrderStatus(order.status);
  const pickup = order.fulfillmentMode === 'counter_pickup';
  const statusLabel = normStatus.replaceAll('_', ' ');
  const payLabel = String(order.paymentStatus || 'PENDING').replaceAll('_', ' ');
  const busy = busyOrderId === order.id;
  const canRetry = order.paymentMode === 'online_prepaid' && ['payment_failed', 'payment_pending'].includes(normStatus);
  const canCancel = ['payment_pending', 'payment_failed', 'submitted', 'order_placed', 'store_assigned', 'accepted', 'store_accepted'].includes(normStatus);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueCategory, setIssueCategory] = useState('DELAY');
  const [issueText, setIssueText] = useState('');
  const steps = [
    ['file-check-outline', 'Order placed', `Submitted to ${order.retailer?.pharmacyName || 'pharmacy'}${order.prescriptionRequired ? ' · Rx checked' : ''}`],
    ['package-variant-closed', 'Pharmacy verification & packing', 'Registered pharmacist review and batch packing'],
    pickup ? ['storefront-outline', 'Ready at counter', 'Collect from pharmacy counter'] : ['moped-outline', 'Out for delivery', order.rider ? `Rider: ${order.rider.fullName}` : 'Courier handover'],
    ['check-decagram-outline', 'Delivered', order.paymentMode === 'cash_on_delivery' ? 'COD settled on delivery' : 'Completed'],
  ];

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <Badge text={statusLabel} tone={statusTone(order.status)} icon="clock-outline" />
          <Badge text={`Pay: ${payLabel}`} tone={order.paymentStatus === 'PAID' || order.paymentStatus === 'COLLECTED' ? 'ok' : order.paymentStatus === 'FAILED' ? 'err' : 'soft'} />
          {!!fulfillmentLabels[order.fulfillmentMode] && <Badge text={fulfillmentLabels[order.fulfillmentMode]} tone="soft" />}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 10 }}>
          <Text style={{ flex: 1, fontSize: 18, fontWeight: '800' }} numberOfLines={1}>
            {order.orderNumber || `Order #${String(order.id).slice(-8).toUpperCase()}`}
          </Text>
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.primaryDark }}>{inrPaise(order.totalPaise)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
          <Icon name="clock-outline" size={13} color={C.muted} />
          <Text style={{ fontSize: 12, color: C.muted }}>
            Placed {timeAgo(order.createdAt)} · {order.retailer?.pharmacyName || 'Verified pharmacy'} · {order.paymentMode === 'cash_on_delivery' ? 'COD' : 'Prepaid'}
          </Text>
        </View>
        {stage > 0 && order.deliveryOtp && !OTP_HIDDEN_STATUSES.includes(String(order.status || '').toLowerCase()) && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, padding: 8, borderRadius: 10, backgroundColor: C.highlight }}>
            <Text style={{ fontSize: 12, color: C.text2, fontWeight: '600' }}>Share OTP at delivery handover</Text>
            <Badge text={`OTP ${order.deliveryOtp}`} tone="mint" />
          </View>
        )}
        {stage > 0 ? (
          <View style={s.track}><View style={[s.trackFill, { width: `${Math.min(1, stage / 4) * 100}%` }]} /></View>
        ) : (
          <Text style={{ fontSize: 12, color: C.errText, marginTop: 8 }}>
            {order.rejectionReason ? `Reason: ${order.rejectionReason}` : 'Order halted'}
          </Text>
        )}
        {(canRetry || canCancel) && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            {canRetry ? <Btn small disabled={busy} title={busy ? 'Updating…' : 'Retry payment'} icon="refresh" onPress={() => onRetryPayment(order)} style={{ flex: 1 }} /> : null}
            {canCancel ? <Btn small variant="soft" disabled={busy} title="Cancel order" icon="close-circle-outline" onPress={() => onCancel(order)} style={{ flex: 1 }} /> : null}
          </View>
        )}
      </Card>

      {(order.substitutions || []).length > 0 && order.substitutions.map((prop) => (
        <SubstitutionProposalCard
          key={prop.id}
          orderId={order.id}
          proposal={prop}
          busy={busy}
          highlighted={highlightProposalId === prop.id}
          onRespond={onRespondSubstitution}
        />
      ))}

      {!pickup && ['rider_assigned', 'picked_up', 'out_for_delivery'].includes(normStatus) && (
        <LiveTrackingPanel order={order} fetchOrderTracking={fetchOrderTracking} />
      )}

      {stage > 0 && (
        <Card>
          <SectionTitle icon="clipboard-check-outline" title="Order progress" right={<Badge text={stage > 4 ? 'Completed' : `Step ${stage} of 4`} tone="mint" />} />
          {steps.map(([icon, title, sub], i) => (
            <Milestone key={title} icon={icon} title={title} sub={sub} last={i === steps.length - 1}
              state={i < stage - 1 ? 'done' : i === stage - 1 ? 'now' : 'next'} />
          ))}
        </Card>
      )}

      {(order.items || []).length > 0 && (
        <Card>
          <SectionTitle icon="pill" title={`Items (${order.items.length})`} />
          {order.items.map((line, index) => {
            const batchLabel = formatBatchExpiry(line.batchNumber, line.expiryDate);
            return (
              <View key={line.id || `${line.medicineId}-${index}`} style={[s.item, { gap: 10, alignItems: 'center' }]}>
                <ProductThumb item={line} size={44} iconSize={20} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600' }}>{line.medicineName || line.name}</Text>
                  <Text style={{ fontSize: 12, color: C.muted }}>Qty {line.quantity} · {line.packSize}</Text>
                  {batchLabel ? (
                    <Text style={{ fontSize: 12, color: C.primaryDark, fontWeight: '600', marginTop: 2 }}>
                      {batchLabel}
                    </Text>
                  ) : null}
                </View>
                <Text style={{ fontSize: 14, fontWeight: '700' }}>{inrPaise(line.lineTotalPaise)}</Text>
              </View>
            );
          })}
          <Text style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>{t('minShelfLife')}</Text>
          {order.deliveryAddress && (
            <T style={{ fontSize: 12, marginTop: 8 }}>
              {pickup ? 'Pickup store: ' : 'Delivery to: '}
              {[order.deliveryAddress.addressLine, order.deliveryAddress.locality, order.deliveryAddress.pincode].filter(Boolean).join(', ')}
            </T>
          )}
          <Btn
            small
            variant="soft"
            icon="stethoscope"
            title={t('askPharmacist')}
            onPress={() => onAskPharmacist?.(order)}
            style={{ marginTop: 10, alignSelf: 'flex-start', minHeight: 44 }}
          />
        </Card>
      )}

      {(order.status === 'REFUND_PENDING' || order.status === 'REFUNDED') && (
        <Card>
          <SectionTitle
            icon="cash-refund"
            title={order.status === 'REFUNDED' ? 'Refund completed' : 'Refund initiated'}
            right={<Badge text={order.status === 'REFUNDED' ? 'REFUNDED' : 'PENDING'} tone={order.status === 'REFUNDED' ? 'ok' : 'warn'} />}
          />
          <T style={{ fontSize: 12 }}>
            {order.payment?.refundReference
              ? `Gateway reference: ${order.payment.refundReference}`
              : 'Refund request logged with payment operations.'}
          </T>
        </Card>
      )}

      {order.status === 'DELIVERED' && (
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
                onPress={() => onSubmitReview(order.id, { rating, comment })}
              />
            </View>
          )}
        </Card>
      )}

      {order.status !== 'PAYMENT_PENDING' && (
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
                  const ok = await onSubmitComplaint(order.id, { category: issueCategory, description: issueText.trim() });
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
    </View>
  );
}

export function OrdersScreen({ navigation, route }) {
  const {
    user, orders, notifications, isOffline, listOrders, setOrders, retryOrderPayment, cancelCustomerOrder,
    initiateRazorpayOrder, fetchOrderTracking, markNotificationRead, submitOrderReview,
    submitOrderComplaint, respondToSubstitution, subscribeOrderStatus,
  } = useApp();
  const { t } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [pharmOrder, setPharmOrder] = useState(null);
  const highlightProposalId = route?.params?.highlightProposalId || null;
  const unreadAlerts = (notifications || []).filter((n) => !n.readAt).slice(0, 3);

  const load = async () => {
    if (!user) return;
    if (!orders.length) setLoadingInitial(true);
    setRefreshing(true);
    try {
      const latest = await listOrders();
      if (Array.isArray(latest)) setOrders(latest);
    } finally {
      setRefreshing(false);
      setLoadingInitial(false);
    }
  };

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

  const handleCancelOrder = async (order) => {
    setBusyOrderId(order.id);
    try {
      await cancelCustomerOrder(order.id, 'Cancelled by customer');
      await load();
    } catch (err) {
      notify('Cancellation failed', err?.message || 'Order cannot be cancelled at this stage.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSubmitReview = async (orderId, payload) => {
    setBusyOrderId(orderId);
    try {
      await submitOrderReview(orderId, payload);
      notify('Thank you!', 'Your rating was recorded.');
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
      return true;
    } catch (err) {
      notify('Issue failed', err?.message || 'Unable to submit issue.');
      return false;
    } finally {
      setBusyOrderId(null);
    }
  };

  useEffect(() => {
    void load();
    const unfocus = navigation.addListener('focus', () => { void load(); });
    return unfocus;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, user?.id]);

  useEffect(() => {
    if (!user || !orders.length || typeof subscribeOrderStatus !== 'function') return undefined;
    const activeOrders = orders.filter((o) => {
      const st = String(o.status || '').toUpperCase();
      return !['DELIVERED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'REFUNDED', 'RETURNED'].includes(st);
    });
    if (!activeOrders.length) return undefined;

    const unsubs = activeOrders.map((ord) =>
      subscribeOrderStatus(ord.id, (update) => {
        if (update?.status) {
          setOrders((prev) =>
            prev.map((o) => (o.id === ord.id ? { ...o, status: update.status, updatedAt: update.updatedAt } : o))
          );
        }
      })
    );

    return () => {
      unsubs.forEach((unsub) => {
        try { unsub?.(); } catch {}
      });
    };
  }, [user, orders, subscribeOrderStatus, setOrders]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header />
      {isOffline ? <OfflineBanner onRetry={load} /> : null}
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={C.primary} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 24, fontWeight: '800' }}>{t('myOrdersTitle')}</Text>
            <Text style={{ fontSize: 13, color: C.text2 }}>{t('myOrdersSub')}</Text>
          </View>
          {user ? <Btn small variant="soft" title={t('retry')} icon="refresh" onPress={load} /> : null}
        </View>

        {!user && (
          <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
            <Text style={{ fontSize: 16, fontWeight: '700' }}>{t('signInOrdersTitle')}</Text>
            <T style={{ textAlign: 'center', marginTop: 4, marginBottom: 12 }}>{t('signInOrdersSub')}</T>
            <Btn title={t('login')} icon="login" onPress={() => navigation.navigate('Login')} />
          </Card>
        )}

        {user && loadingInitial && !orders.length ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : null}

        {user && unreadAlerts.length > 0 && (
          <Card>
            <SectionTitle icon="bell-ring-outline" title={`Updates (${unreadAlerts.length})`} />
            <View style={{ gap: 8 }}>
              {unreadAlerts.map((n) => (
                <View key={n.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700' }}>{n.title}</Text>
                    <Text style={{ fontSize: 12, color: C.text2 }}>{n.body}</Text>
                  </View>
                  <Btn small variant="soft" title="Read" onPress={() => void markNotificationRead(n.id)} />
                </View>
              ))}
            </View>
          </Card>
        )}

        {user && orders.map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            busyOrderId={busyOrderId}
            highlightProposalId={highlightProposalId}
            fetchOrderTracking={fetchOrderTracking}
            onSubmitReview={handleSubmitReview}
            onSubmitComplaint={handleSubmitComplaint}
            onRespondSubstitution={handleRespondSubstitution}
            onAskPharmacist={(ord) => setPharmOrder(ord)}
            onRetryPayment={handleRetryPayment}
            onCancel={handleCancelOrder}
          />
        ))}

        {user && !loadingInitial && !orders.length && (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <View style={s.emptyIc}><Icon name="clipboard-check-outline" size={36} color={C.primaryDark} /></View>
            <Text style={{ fontSize: 18, fontWeight: '700', marginTop: 12 }}>{t('noOrdersYet')}</Text>
            <T style={{ textAlign: 'center', marginTop: 4 }}>Orders placed at nearby verified pharmacies appear here immediately.</T>
          </Card>
        )}
        <Btn title={t('browseMedicines')} icon="magnify" onPress={() => navigation.navigate('Medicines')} />
      </ScrollView>
      <AskPharmacistModal
        visible={Boolean(pharmOrder)}
        onClose={() => setPharmOrder(null)}
        orderId={pharmOrder?.id || null}
        storeId={pharmOrder?.storeId || pharmOrder?.retailerId || null}
      />
    </View>
  );
}

const s = StyleSheet.create({
  track: { height: 6, borderRadius: 3, backgroundColor: C.input, marginTop: 12, overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3, backgroundColor: C.primaryDark },
  node: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.input, alignItems: 'center', justifyContent: 'center' },
  rail: { width: 2, flex: 1, minHeight: 18, backgroundColor: C.border, marginVertical: 2 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: C.well },
  emptyIc: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  subCol: { flex: 1, backgroundColor: C.white, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: C.border, gap: 3 },
  subLbl: { fontSize: 12, fontWeight: '700', color: C.muted },
  subName: { fontSize: 14, fontWeight: '700', color: C.text },
  subMeta: { fontSize: 12, color: C.text2 },
  subPrice: { fontSize: 15, fontWeight: '800', color: C.text, marginTop: 4 },
});

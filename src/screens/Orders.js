import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Btn, Card, Icon, SectionTitle, T, Text } from '../ui';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { inrPaise } from '../apiClient';
import { C } from '../theme';
import { Header } from './Catalog';
import { OfflineBanner, SkeletonCard } from '../components/NetworkAndSkeleton';
import { headlineOf, showsOtp, stageOf, statusTone } from '../orderDetails.mjs';
import { normalizeOrderStatus } from '../utils/trustHelpers.mjs';

const timeAgo = (iso) => {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours} hr${hours > 1 ? 's' : ''} ago` : new Date(iso).toLocaleDateString();
};

const needsAnswer = (p) => p.status === 'PENDING_CUSTOMER_APPROVAL' && Date.parse(p.expiresAt) > Date.now();

/** One order in the list; tapping it opens everything about it. */
function OrderRow({ order, onOpen }) {
  const stage = stageOf(order);
  const names = (order.items || []).filter((l) => l.isAvailable !== false).map((l) => l.medicineName || l.name);
  const waiting = (order.substitutions || []).some(needsAnswer);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open order ${order.orderNumber}`} onPress={onOpen} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Badge text={normalizeOrderStatus(order.status).replaceAll('_', ' ')} tone={statusTone(order.status)} icon="clock-outline" />
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.primaryDark }}>{inrPaise(order.totalPaise)}</Text>
        </View>
        <Text style={{ fontSize: 16, fontWeight: '800', marginTop: 10 }}>{headlineOf(order)}</Text>
        {names.length ? <Text style={{ fontSize: 13, color: C.text2, marginTop: 2 }} numberOfLines={2}>{names.slice(0, 2).join(', ')}{names.length > 2 ? ` and ${names.length - 2} more` : ''}</Text> : null}
        <Text style={{ fontSize: 13, color: C.text2, marginTop: 6 }}>{order.orderNumber || `Order #${String(order.id).slice(-8).toUpperCase()}`}</Text>
        <Text style={{ fontSize: 12, color: C.text2 }}>Placed {timeAgo(order.createdAt)} · {order.retailer?.pharmacyName || order.store?.pharmacyName || 'Pharmacy'}</Text>
        {waiting ? <View style={{ marginTop: 8 }}><Badge text="The pharmacy suggests a change. Please answer" tone="warn" icon="swap-horizontal-bold" /></View> : null}
        {showsOtp(order) ? (
          <View style={s.otp}>
            <Text style={{ flex: 1, fontSize: 12, color: C.text2, fontWeight: '600' }}>Share OTP at delivery handover</Text>
            <Badge text={`OTP ${order.deliveryOtp}`} tone="mint" />
          </View>
        ) : null}
        {stage > 0 && stage < 5 ? <View style={s.track}><View style={[s.trackFill, { width: `${(stage / 4) * 100}%` }]} /></View> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2, marginTop: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.primaryDark }}>View details</Text>
          <Icon name="chevron-right" size={18} color={C.primaryDark} />
        </View>
      </Card>
    </Pressable>
  );
}

export function OrdersScreen({ navigation, route }) {
  const {
    user, orders, notifications, isOffline, listOrders, setOrders, markNotificationRead, subscribeOrderStatus,
  } = useApp();
  const { t } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(Boolean(user) && !orders.length);
  const { highlightOrderId, highlightProposalId } = route?.params || {};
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

  // A tapped notification opens its order straight away.
  useEffect(() => {
    if (!user || !highlightOrderId) return;
    navigation.setParams({ highlightOrderId: undefined, highlightProposalId: undefined });
    navigation.navigate('OrderDetails', { orderId: highlightOrderId, highlightProposalId });
  }, [highlightOrderId, highlightProposalId, navigation, user]);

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
          <OrderRow key={order.id} order={order} onOpen={() => navigation.navigate('OrderDetails', { orderId: order.id })} />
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
    </View>
  );
}

const s = StyleSheet.create({
  track: { height: 6, borderRadius: 3, backgroundColor: C.input, marginTop: 12, overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3, backgroundColor: C.primaryDark },
  otp: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, padding: 8, borderRadius: 10, backgroundColor: C.highlight },
  emptyIc: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
});

import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Btn, Card, confirmAction, Footer, Icon, notify, T, Text } from '../ui';
import { useApp } from '../store';
import { DemoBanner } from '../components/DemoBanner';
import { useTranslation } from '../i18n';
import { useRequireLogin } from '../useRequireLogin';
import { BRAND, C } from '../theme';
import { buildReorderPlan } from '../utils/trustHelpers.mjs';

export function RefillsScreen({ navigation }) {
  const {
    user, orders, listOrders, medicines, setQty, selectedRetailer, selectRetailer,
    refillReminders, loadRefillReminders, saveRefillReminder, removeRefillReminder,
    subscriptions, loadSubscriptions, startSubscription, updateSubscription, cancelSubscription,
    demoMode,
  } = useApp();
  const { t } = useTranslation();
  const [busyItemId, setBusyItemId] = useState(null);
  const [busySubId, setBusySubId] = useState(null);
  const requireLogin = useRequireLogin();

  useEffect(() => {
    if (user) {
      void listOrders().catch(() => undefined);
      void loadRefillReminders().catch(() => undefined);
      void loadSubscriptions().catch(() => undefined);
    }
  }, [user, listOrders, loadRefillReminders, loadSubscriptions]);

  const refillableOrders = (orders || []).filter((o) => Array.isArray(o.items) && o.items.length > 0);
  const reminderByItem = new Map((refillReminders || []).map((r) => [r.itemId, r]));

  const catalogById = new Map((medicines || []).map((m) => [m.itemId || m.id, m]));

  const handleReorderToCart = (order) => {
    const storeId = order.retailer?.id || order.store?.id || order.storeId || order.retailerId;
    const sameStore = selectedRetailer?.id && selectedRetailer.id === storeId;
    const plan = buildReorderPlan(order, sameStore ? catalogById : null);

    if (!plan.added.length) {
      notify('Items unavailable', 'None of the items from this order are currently in stock here. Browse medicines to pick an alternative.');
      return;
    }

    if (storeId && selectedRetailer?.id !== storeId) {
      selectRetailer(storeId, { resetCart: true });
    }
    for (const entry of plan.added) {
      setQty(entry.id, entry.qty, storeId || selectedRetailer?.id);
    }

    const extra = [
      plan.unavailable.length ? `${plan.unavailable.length} item(s) out of stock were skipped.` : '',
      plan.requiresRxCheck ? 'Please review prescription status in Cart before checkout.' : '',
    ].filter(Boolean).join(' ');

    notify('Added to cart', `${plan.added.length} item(s) added to your cart.${extra ? ` ${extra}` : ''}`);
    navigation.navigate('Main', { screen: 'Cart' });
  };

  const handleToggleReminder = async (item, storeId) => {
    if (!requireLogin('Log in to set a refill reminder.')) return;
    const itemId = item.itemId || item.medicineId;
    if (!itemId) return;
    setBusyItemId(itemId);
    try {
      const existing = reminderByItem.get(itemId);
      if (existing) {
        await removeRefillReminder(existing.id);
        notify('Reminder turned off', 'You will not receive refill reminders for this item.');
      } else {
        await saveRefillReminder({
          itemId,
          itemName: item.medicineName || item.name || itemId,
          storeId: storeId || null,
          intervalDays: 30,
          active: true,
        });
        notify('Reminder set', 'We will remind you every 30 days. You are never charged automatically.');
      }
    } catch (err) {
      notify('Could not update reminder', err?.message || 'Please try again.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleStartSubscription = async () => {
    if (!requireLogin('Log in to start an auto-refill subscription.')) return;
    const chronic = (medicines || []).find((m) => String(m.category || '').toLowerCase() === 'chronic')
      || (medicines || []).find((m) => m.prescriptionRequired);
    if (!chronic) {
      notify('No chronic medicine found', 'Add a chronic medicine to the catalog before starting a subscription.');
      return;
    }
    try {
      const sub = await startSubscription({
        medicineId: chronic.id,
        quantity: 3,
        intervalDays: 30,
        paymentMode: 'cash_on_delivery',
      });
      if (sub) notify('Auto-refill started', `${sub.medicineName} is scheduled every ${sub.intervalDays} days.`);
    } catch (err) {
      notify('Could not start subscription', err?.message || 'Please try again.');
    }
  };

  const handleSubscriptionAction = async (sub, patch, successMessage) => {
    setBusySubId(sub.id);
    try {
      const updated = await updateSubscription(sub.id, patch);
      if (updated) notify('Subscription updated', successMessage);
    } catch (err) {
      notify('Could not update subscription', err?.message || 'Please try again.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleCancelSubscription = (sub) => {
    confirmAction(
      'Cancel auto-refill?',
      `${sub.medicineName} will be cancelled. Any already scheduled refill will be cancelled too.`,
      'Cancel subscription',
      async () => {
        setBusySubId(sub.id);
        try {
          const updated = await cancelSubscription(sub.id);
          if (updated) notify('Auto-refill cancelled', `${sub.medicineName} has been cancelled.`);
        } catch (err) {
          notify('Could not cancel subscription', err?.message || 'Please try again.');
        } finally {
          setBusySubId(null);
        }
      },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {demoMode ? <DemoBanner /> : null}
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <Card style={{ backgroundColor: C.teal50, borderColor: C.mint }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="pill" size={20} color={C.primaryDark} />
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.primaryDark }}>{t('refillsBannerTitle')}</Text>
          </View>
          <Text style={{ fontSize: 13, color: C.text2, marginTop: 4, lineHeight: 19 }}>{t('refillsBannerSub')}</Text>
          <Text style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>{BRAND.brand.disclaimers.refillRecordsTitle}</Text>
        </Card>

        <Card style={{ backgroundColor: C.primaryBg, borderColor: C.primary }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="refresh" size={22} color={C.primaryDark} />
            <Text style={{ flex: 1, fontSize: 17, fontWeight: '800', color: C.text }}>Auto-refill & subscriptions</Text>
            {demoMode ? <Badge text="DEMO" tone="warn" /> : null}
          </View>
          <Text style={{ fontSize: 13, color: C.text2, marginTop: 6, lineHeight: 19 }}>
            Schedule repeat refills for chronic medicines. Pause, change cadence, or cancel anytime. Refills still pass normal pharmacy checks.
          </Text>
          {demoMode ? (
            <Text style={{ fontSize: 12, color: C.warnText, marginTop: 6 }}>
              Demo: no payment gateway is connected. Subscriptions are scheduled locally; no charge is simulated.
            </Text>
          ) : null}
          {subscriptions.length === 0 ? (
            <View style={{ gap: 8, marginTop: 10 }}>
              <Text style={{ fontSize: 13, color: C.text2 }}>No active subscriptions yet.</Text>
              <Btn title="Start auto-refill" icon="refresh" onPress={() => { void handleStartSubscription(); }} style={{ alignSelf: 'flex-start' }} />
            </View>
          ) : (
            <View style={{ gap: 10, marginTop: 10 }}>
              {subscriptions.map((sub) => {
                const busy = busySubId === sub.id;
                const active = sub.status === 'active';
                return (
                  <View key={sub.id} style={{ backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 12, gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: C.text }}>{sub.medicineName}</Text>
                        <Text style={{ fontSize: 12, color: C.text2 }}>
                          {sub.pack} · Qty {sub.quantity} · Every {sub.intervalDays} days
                        </Text>
                      </View>
                      <Badge text={active ? 'ACTIVE' : String(sub.status || 'PAUSED').toUpperCase()} tone={active ? 'ok' : 'warn'} />
                    </View>
                    <Text style={{ fontSize: 12, color: C.text2 }}>
                      Next refill: {sub.nextRefillAt ? new Date(sub.nextRefillAt).toLocaleDateString() : 'Not scheduled'} ·{' '}
                      {sub.paymentMode === 'cash_on_delivery' ? 'Cash on delivery' : 'Prepaid'}
                    </Text>
                    <Text style={{ fontSize: 11, color: C.muted }}>
                      {active ? 'Auto-refill is active and will follow normal prescription/stock checks.' : 'Subscription paused. Start again when ready.'}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
                      <Btn small title={busy ? 'Updating…' : active ? 'Pause' : 'Resume'} disabled={busy} onPress={() => { void handleSubscriptionAction(sub, { status: active ? 'paused' : 'active' }, active ? 'Subscription paused.' : 'Subscription resumed.'); }} />
                      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>Cadence</Text>
                        {[30, 60, 90].map((days) => (
                          <Pressable
                            key={days}
                            accessibilityRole="button"
                            accessibilityLabel={`Set cadence to ${days} days`}
                            disabled={busy}
                            onPress={() => { void handleSubscriptionAction(sub, { intervalDays: days }, `Cadence updated to ${days} days.`); }}
                            style={{
                              minWidth: 42, minHeight: 36, borderRadius: 8, paddingHorizontal: 8, justifyContent: 'center',
                              borderWidth: 1, borderColor: sub.intervalDays === days ? C.primary : C.border,
                              backgroundColor: sub.intervalDays === days ? C.teal50 : C.white,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '700', color: sub.intervalDays === days ? C.primaryDark : C.text2 }}>{days}d</Text>
                          </Pressable>
                        ))}
                      </View>
                      <Btn small variant="danger" title="Cancel" disabled={busy} onPress={() => handleCancelSubscription(sub)} />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        {!user ? (
          <Card style={{ alignItems: 'center', padding: 24, gap: 10 }}>
            <Icon name="account-lock-outline" size={36} color={C.primaryDark} />
            <Text style={{ fontSize: 16, fontWeight: '700' }}>Sign in to see your medicines</Text>
            <T style={{ textAlign: 'center' }}>Your past orders appear here so you can refill to your cart or set optional reminders.</T>
            <Btn title={t('login')} icon="login" onPress={() => navigation.navigate('Login')} />
          </Card>
        ) : refillableOrders.length === 0 ? (
          <Card style={{ alignItems: 'center', padding: 24, gap: 10 }}>
            <Icon name="clipboard-text-clock-outline" size={36} color={C.primaryDark} />
            <Text style={{ fontSize: 16, fontWeight: '700' }}>No past orders to refill yet</Text>
            <T style={{ textAlign: 'center' }}>Once you place an order with a verified pharmacy, it appears here for one-tap reorder.</T>
            <Btn title={t('browseMedicines')} icon="magnify" onPress={() => navigation.navigate('Main', { screen: 'Medicines' })} />
          </Card>
        ) : (
          refillableOrders.map((order) => {
            const storeId = order.retailer?.id || order.store?.id || order.storeId || order.retailerId;
            const dateLabel = order.createdAt
              ? new Date(order.createdAt).toLocaleDateString()
              : BRAND.brand.disclaimers.refillRecordDate;
            const kindLabel = order.prescriptionRequired
              ? BRAND.brand.disclaimers.refillRepeatPrescription
              : BRAND.brand.disclaimers.refillSamplePrescription;
            return (
              <Card key={order.id} style={s.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: C.text }}>
                      {order.retailer?.pharmacyName || order.storeName || kindLabel}
                    </Text>
                    <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                      {order.orderNumber}{dateLabel ? ` · ${dateLabel}` : ''} · {kindLabel}
                    </Text>
                  </View>
                  {order.prescriptionRequired ? <Badge text="Rx" tone="err" /> : <Badge text="OTC" tone="ok" />}
                </View>

                <View style={s.meds}>
                  {order.items.map((item) => {
                    const itemId = item.itemId || item.medicineId;
                    const rem = reminderByItem.get(itemId);
                    const busy = busyItemId === itemId;

                    return (
                      <View key={item.id || itemId} style={s.medRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>
                            {item.medicineName || item.name}
                          </Text>
                          <Text style={{ fontSize: 12, color: C.text2 }}>Qty {item.quantity}</Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={rem ? t('removeReminder') : t('remindMe30')}
                          disabled={busy}
                          onPress={() => { void handleToggleReminder(item, storeId); }}
                          style={[s.remBtn, rem && s.remBtnOn]}
                        >
                          <Icon name={rem ? 'bell-check' : 'bell-outline'} size={16} color={rem ? C.primaryDark : C.text2} />
                          <Text style={{ fontSize: 12, fontWeight: '700', color: rem ? C.primaryDark : C.text2 }}>
                            {rem ? t('reminderActive', { days: rem.intervalDays }) : t('remindMe30')}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>

                <Btn
                  title={t('reorderToCart')}
                  icon="cart-plus"
                  accessibilityLabel={`${t('reorderToCart')} ${order.orderNumber}`}
                  onPress={() => handleReorderToCart(order)}
                  style={{ marginTop: 12, minHeight: 48 }}
                />
              </Card>
            );
          })
        )}
      </ScrollView>
      <Footer>
        <Text style={{ fontSize: 12, color: C.text2, textAlign: 'center' }}>
          Reordering adds items to your cart only. Prescription validity and final prices are always checked before checkout.
        </Text>
      </Footer>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: C.border },
  meds: { gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: C.border },
  medRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  remBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 8, minHeight: 40,
    borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.highlight,
  },
  remBtnOn: { borderColor: C.primary, backgroundColor: C.teal50 },
});

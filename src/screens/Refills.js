import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Btn, Card, Footer, Icon, notify, T, Text } from '../ui';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { useRequireLogin } from '../useRequireLogin';
import { BRAND, C } from '../theme';
import { buildReorderPlan } from '../utils/trustHelpers.mjs';

export function RefillsScreen({ navigation }) {
  const {
    user, orders, listOrders, medicines, setQty, selectedRetailer, selectRetailer,
    refillReminders, loadRefillReminders, saveRefillReminder, removeRefillReminder,
  } = useApp();
  const { t } = useTranslation();
  const [busyItemId, setBusyItemId] = useState(null);
  const requireLogin = useRequireLogin();

  useEffect(() => {
    if (user) {
      void listOrders().catch(() => undefined);
      void loadRefillReminders().catch(() => undefined);
    }
  }, [user, listOrders, loadRefillReminders]);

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

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <Card style={{ backgroundColor: C.teal50, borderColor: C.mint }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="pill" size={20} color={C.primaryDark} />
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.primaryDark }}>{t('refillsBannerTitle')}</Text>
          </View>
          <Text style={{ fontSize: 13, color: C.text2, marginTop: 4, lineHeight: 19 }}>{t('refillsBannerSub')}</Text>
          <Text style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>{BRAND.brand.disclaimers.refillRecordsTitle}</Text>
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

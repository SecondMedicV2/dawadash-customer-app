import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { C } from '../theme';
import { Badge, Btn, Icon, notify } from '../ui';
import { useApp } from '../store';
import { ProductThumb } from '../components/ProductThumb';
import { inrPaise } from '../apiClient';
import { formatBatchExpiry } from '../utils/trustHelpers.mjs';

export function ProductDetailsScreen({ route }) {
  const { setQty, selectedRetailer, count } = useApp();
  const navigation = useNavigation();
  const item = route.params?.item || {};
  const goBack = useCallback(() => navigation.goBack(), [navigation]);

  const price = inrPaise(item.finalUnitPricePaise || item.sellingPricePaise || item.price || 0);
  const mrp = item.mrpPaise || item.mrp ? inrPaise(item.mrpPaise || item.mrp) : null;
  const off = item.mrpPaise && item.finalUnitPricePaise
    ? Math.max(0, Math.round((1 - item.finalUnitPricePaise / item.mrpPaise) * 100))
    : item.mrp && item.price && item.mrp > item.price
      ? Math.round((1 - item.price / item.mrp) * 100)
      : 0;
  const available = Number(item.availableQuantity ?? item.stockQuantity ?? 0);
  const inStock = item.inStock !== false && available > 0;
  const batchLine = formatBatchExpiry(item.batchNumber, item.expiryDate);

  const addOne = () => {
    if (!selectedRetailer) { notify('Select a pharmacy first', 'Pick a nearby verified store before adding to cart.'); return; }
    if (!inStock) { notify('Out of stock', `${item.name || 'This product'} is currently unavailable.`); return; }
    setQty(item.id || item.itemId, (count || 0) + 1, item.retailerId || item.storeId || selectedRetailer.id);
    void navigation.goBack();
  };

  const detailRows = [
    { label: 'Brand', value: item.brand || '-' },
    { label: 'Generic / salt', value: item.salt || item.saltComposition || '-' },
    { label: 'Strength', value: item.strength || '-' },
    { label: 'Dosage form', value: item.dosageForm || '-' },
    { label: 'Pack size', value: item.pack || item.packSize || '-' },
    { label: 'Category', value: item.category || '-' },
    { label: 'Type', value: item.type || (item.prescriptionRequired ? 'Rx' : 'OTC') },
    { label: 'MRP', value: mrp || '-' },
    { label: 'Your price', value: price },
    { label: 'Unit', value: item.unit || '-' },
    { label: 'GST', value: item.gstRatePercent != null ? `${item.gstRatePercent}%` : '-' },
    { label: 'Batch', value: item.batchNumber || item.batch || '-' },
    { label: 'Expiry', value: item.expiryDate || item.expiry || '-' },
    { label: 'Retailer', value: item.retailerName || item.storeName || '-' },
    { label: 'Distance', value: item.distanceKm != null ? `${item.distanceKm} km` : '-' },
    { label: 'Availability', value: inStock ? `${available} in stock` : 'Out of stock' },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 90 }}>
      <View style={s.headerRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} style={s.back}>
          <Icon name="chevron-back-outline" size={22} color={C.text} />
        </Pressable>
        <Text style={s.title}>{item.name || item.medicineName || 'Product details'}</Text>
      </View>

      <View style={s.imageCard}>
        <ProductThumb item={item} size={140} iconSize={48} style={s.thumb} />
        {item.prescriptionRequired && <Badge text="Rx required" tone="err" icon="alert-circle-outline" style={s.rxBadge} />}
        {off > 0 && mrp && <View style={s.offChip}><Text style={s.offText}>{off}% OFF</Text></View>}
      </View>

      <View style={s.priceRow}>
        <Text style={s.price}>{price}</Text>
        {mrp && <Text style={s.mrp}>{mrp}</Text>}
        {off > 0 && mrp && <View style={s.off}><Text style={s.offText}>{off}% OFF</Text></View>}
      </View>

      {batchLine ? (
        <View style={s.batch}>
          <Icon name={item.expirySoon ? 'alert-circle-outline' : 'package-outline'} size={14} color={item.expirySoon ? C.warnText : C.primaryDark} />
          <Text style={{ flex: 1, fontSize: 11, fontWeight: '600', color: item.expirySoon ? C.warnText : C.text2 }}>{batchLine}{item.expirySoon ? ' · Expiring soon' : ''}</Text>
        </View>
      ) : null}

      <View style={s.section}>
        <Text style={s.sectionTitle}>Product details</Text>
        {detailRows.map((row, i) => (
          <View key={i} style={s.row}>
            <Text style={s.rowLabel}>{row.label}</Text>
            <Text style={s.rowValue}>{row.value}</Text>
          </View>
        ))}
      </View>

      <View style={s.section}>
        <Text style={s.sectionTitle}>About</Text>
        <Text style={s.about}>
          {item.name || item.medicineName} ({item.brand || ''}) is a {String(item.category || '').toLowerCase()} {item.dosageForm ? item.dosageForm.toLowerCase() : 'medicine'}
          {item.strength ? ` containing ${item.strength}` : ''}{item.pack ? `, ${item.pack}` : ''}.
          {item.prescriptionRequired ? ' A valid prescription is required before this can be dispensed.' : ' Available without a prescription.'}
          Dispensed only by licensed and verified pharmacies. Prices include store GST.
        </Text>
      </View>

      {!inStock ? (
        <View style={s.oos}>
          <Icon name="alert-circle-outline" size={20} color={C.errText} />
          <Text style={s.oosText}>Out of stock at {item.retailerName || item.storeName || 'this pharmacy'}.</Text>
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`Add ${item.name || item.medicineName || 'product'} to cart`} disabled={!selectedRetailer} onPress={addOne} style={s.addBar}>
          <View style={s.addBarLeft}>
            <Text style={s.addBarQty}>{count > 0 ? `${count} in cart` : 'Add to cart'}</Text>
            <Text style={s.addBarPrice}>{price}</Text>
          </View>
          <Text style={s.addBarTitle}>{selectedRetailer ? 'Add to cart' : 'Select pharmacy'}</Text>
          <Icon name="cart-outline" size={20} color={C.white} />
        </Pressable>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  back: { padding: 6 },
  title: { flex: 1, fontSize: 20, fontWeight: '800', color: C.text },
  imageCard: { alignItems: 'center', gap: 8, marginBottom: 12 },
  thumb: { width: 140, height: 140, borderRadius: 18 },
  rxBadge: { position: 'absolute', top: 8, right: 8, zIndex: 2 },
  offChip: { position: 'absolute', bottom: 6, left: 6, zIndex: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 4 },
  price: { fontSize: 26, fontWeight: '800', color: C.primaryDark },
  mrp: { fontSize: 14, color: C.muted, textDecorationLine: 'line-through' },
  off: { backgroundColor: '#ECFDF5', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  offText: { fontSize: 12, fontWeight: '800', color: '#047857' },
  batch: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: C.warnBg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: C.border, marginBottom: 14 },
  section: { marginTop: 14, marginBottom: 8 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: C.primaryDark, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderColor: C.border },
  rowLabel: { fontSize: 13, color: C.text2, flex: 1 },
  rowValue: { fontSize: 13, fontWeight: '600', color: C.text },
  about: { fontSize: 13, color: C.text2, lineHeight: 20 },
  oos: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.errBg, borderRadius: 12, padding: 12, marginBottom: 8 },
  oosText: { flex: 1, fontSize: 13, color: C.errText, fontWeight: '600' },
  addBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.primaryDark, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  addBarLeft: { flex: 1 },
  addBarQty: { fontSize: 12, color: C.mint, fontWeight: '700' },
  addBarPrice: { fontSize: 14, color: C.white, fontWeight: '800' },
  addBarTitle: { fontSize: 15, fontWeight: '800', color: C.white },
});

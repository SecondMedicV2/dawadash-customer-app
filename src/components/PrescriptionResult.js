import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { C } from '../theme';
import { Badge, Btn, Card, Icon, notify, SectionTitle, Stepper, T, Text } from '../ui';
import { inrPaise } from '../apiClient';
import { callUrl, READING_MESSAGES, summarizeReading, whatsappUrl } from '../prescriptionReading.mjs';

const NOT_ADDED = {
  unavailable: ['Not in stock at this pharmacy', 'package-variant-closed'],
  unclear: ['Handwriting not clear', 'help-circle-outline'],
  not_online: ['Cannot be sold online', 'cancel'],
};

function ProductLine({ item, note, children }) {
  return (
    <View style={s.line}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700' }}>{item.name}</Text>
        <Text style={s.sub}>{[item.packSize, inrPaise(item.finalUnitPricePaise)].filter(Boolean).join(' · ')}</Text>
        {note ? <Text style={s.sub}>{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const quantityNote = (line) => {
  if (line.limitedStock) return 'Fewer in stock than you need';
  return line.unitsNeeded ? `${line.unitsNeeded} needed as prescribed` : 'Check how many you need';
};

function ContactPharmacy({ reading, summary, customerName }) {
  const { store } = reading;
  const call = callUrl(store?.phone);
  const whatsapp = whatsappUrl({
    phone: store?.phone,
    pharmacyName: store?.pharmacyName,
    customerName,
    shareLink: reading.shareLink,
    missing: summary.missingNames,
  });
  const open = (url) => Linking.openURL(url).catch(() => notify('Could not open', `Call ${store.phone}`));
  if (!store) return null;
  return (
    <Card>
      <SectionTitle icon="storefront-outline" title={store.pharmacyName || 'Pharmacy'} />
      {call ? (
        <View style={{ gap: 10 }}>
          <T>{`Phone: ${store.phone}`}</T>
          <Btn title="Call pharmacy" icon="phone" variant="secondary" onPress={() => open(call)} />
          {whatsapp ? <Btn title="Send on WhatsApp" icon="whatsapp" variant="secondary" onPress={() => open(whatsapp)} /> : null}
          {whatsapp && reading.shareLink ? (
            <T style={{ fontSize: 12 }}>The message has a link to your prescription. Anyone with the link can open it for 24 hours.</T>
          ) : null}
        </View>
      ) : <T>This pharmacy has not added a phone number. You can still place an order with the prescription attached.</T>}
    </Card>
  );
}

export function PrescriptionResult({ reading, cart, setQty, customerName, onScanAgain, onContinue }) {
  const summary = summarizeReading(reading);
  const { added, choose, notAdded, needsPharmacy } = summary;
  const storeId = reading.store?.id;
  const nothingRead = !reading.items.length;
  const attached = reading.reason !== 'file_missing';
  const [failTitle, failText] = READING_MESSAGES[reading.reason] || READING_MESSAGES.reader_unavailable;

  return (
    <View style={{ gap: 14 }}>
      {nothingRead ? (
        <Card style={{ backgroundColor: C.warnBg }}>
          <SectionTitle icon="alert-circle-outline" title={failTitle} style={{ marginBottom: 6 }} />
          <T>{failText}</T>
          {attached ? <T style={{ marginTop: 6 }}>You can also continue and choose the medicines yourself. The pharmacist checks the prescription before your order is sent.</T> : null}
        </Card>
      ) : (
        <T>Compare this with your paper prescription. The pharmacist checks it again before your order is sent.</T>
      )}

      {added.length ? (
        <Card>
          <SectionTitle icon="cart-check" title="Added to your cart" right={<Badge text={String(added.length)} />} />
          {added.map((line, i) => (
            <ProductLine key={`${line.item.id}-${i}`} item={line.item}
              note={[line.directions, quantityNote(line)].filter(Boolean).join(' · ')}>
              {cart[line.item.id]
                ? <Stepper qty={cart[line.item.id]} onChange={(n) => setQty(line.item.id, Math.min(n, line.item.stockQuantity), storeId)} />
                : <Btn small variant="soft" title="Add" accessibilityLabel={`Add ${line.item.name}`} onPress={() => setQty(line.item.id, line.quantity, storeId)} />}
            </ProductLine>
          ))}
        </Card>
      ) : null}

      {choose.map((line, i) => (
        <Card key={`choose-${i}`}>
          <SectionTitle icon="help-circle-outline" title={`Prescription says “${line.label}”`} style={{ marginBottom: 4 }} />
          <T style={{ marginBottom: 6 }}>Add only the one that matches your prescription. If you are not sure, ask the pharmacy.</T>
          {line.options.map(({ item, quantity }) => (
            <ProductLine key={item.id} item={item}>
              {cart[item.id]
                ? <Stepper qty={cart[item.id]} onChange={(n) => setQty(item.id, Math.min(n, item.stockQuantity), storeId)} />
                : <Btn small variant="soft" title="Add" accessibilityLabel={`Add ${item.name}`} onPress={() => setQty(item.id, quantity, storeId)} />}
            </ProductLine>
          ))}
        </Card>
      ))}

      {notAdded.length ? (
        <Card>
          <SectionTitle icon="alert-circle-outline" title="Not added" right={<Badge text={String(notAdded.length)} tone="warn" />} />
          {notAdded.map((line, i) => (
            <View key={`missing-${i}`} style={s.line}>
              <Icon name={NOT_ADDED[line.status][1]} size={20} color={C.warnText} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700' }}>{line.label}</Text>
                <Text style={s.sub}>{NOT_ADDED[line.status][0]}</Text>
              </View>
            </View>
          ))}
          <T style={{ marginTop: 8 }}>Please call the pharmacy or send them the prescription on WhatsApp for these.</T>
        </Card>
      ) : null}

      {attached ? <Btn title="Continue with prescription" icon="arrow-right" onPress={onContinue} /> : null}
      {needsPharmacy || choose.length ? <ContactPharmacy reading={reading} summary={summary} customerName={customerName} /> : null}

      <Btn title="Scan again" icon="camera" variant="soft" onPress={onScanAgain} />
    </View>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderColor: C.border },
  sub: { fontSize: 12, color: C.text2, marginTop: 2 },
});

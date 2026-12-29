import React, { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Btn, Icon, notify, Text } from '../ui';
import { C, F } from '../theme';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { stageOf } from '../orderDetails.mjs';
import { useRequireLogin } from '../useRequireLogin';
import { OrderChat } from './OrderChat';
import { callUrl, whatsappChatUrl } from '../prescriptionReading.mjs';

/** Ways to reach the pharmacist: a chat, a call or WhatsApp. */
export function AskPharmacistModal({ visible, onClose, itemName = null }) {
  const { orders, selectedRetailer } = useApp();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const running = orders.filter((o) => { const stage = stageOf(o); return stage > 0 && stage < 5; }).slice(0, 3);
  const requireLogin = useRequireLogin();
  const [chatOpen, setChatOpen] = useState(false);
  const phone = selectedRetailer?.phone;
  const call = callUrl(phone);
  const whatsapp = whatsappChatUrl(phone, `Hello ${selectedRetailer?.pharmacyName || ''}, I have a question${itemName ? ` about ${itemName}` : ''}.`);
  const open = (url) => Linking.openURL(url).catch(() => notify('Could not open', `Call ${phone}`));

  const startChat = () => {
    onClose?.();
    if (requireLogin('Log in to chat with the pharmacist.')) setChatOpen(true);
  };

  return (
    <>
    {selectedRetailer ? <OrderChat visible={chatOpen} onClose={() => setChatOpen(false)} storeId={selectedRetailer.id} storeName={selectedRetailer.pharmacyName} /> : null}
    <Modal visible={Boolean(visible)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="stethoscope" size={22} color={C.primaryDark} />
            <Text style={{ flex: 1, fontSize: 18, fontFamily: F.h7, color: C.text }}>{t('pharmacistTitle')}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('close')} onPress={onClose} style={s.close}>
              <Icon name="close" size={22} color={C.text2} />
            </Pressable>
          </View>

          <View style={s.emergency}>
            <Icon name="alert-circle-outline" size={18} color={C.errText} />
            <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: C.errText }}>{t('pharmacistEmergency')}</Text>
          </View>

          {selectedRetailer ? <Btn title={t('chatPharmacist')} icon="message-text-outline" onPress={startChat} /> : null}
          {running.map((o) => (
            <Btn key={o.id} variant="secondary" icon="message-text-outline" title={`${t('chatAboutOrder')} ${String(o.orderNumber).split('-').pop()}`}
              onPress={() => { onClose?.(); navigation.navigate('OrderDetails', { orderId: o.id, openChat: Date.now() }); }} />
          ))}

          <Text style={{ fontSize: 13, color: C.text2, lineHeight: 19 }}>
            {selectedRetailer?.pharmacyName || t('pharmacistNoStore')}{phone ? ` · ${phone}` : ''}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {call ? <Btn title={t('callPharmacy')} icon="phone" onPress={() => open(call)} style={{ flex: 1, minHeight: 48 }} /> : null}
            {whatsapp ? <Btn variant="secondary" title="WhatsApp" icon="whatsapp" onPress={() => open(whatsapp)} style={{ flex: 1, minHeight: 48 }} /> : null}
          </View>
          {selectedRetailer && !call ? <Text style={{ fontSize: 13, color: C.text2 }}>{t('pharmacistNoPhone')}</Text> : null}
          <Text style={{ fontSize: 12, color: C.text2, lineHeight: 18 }}>{t('pharmacistChatHint')}</Text>
        </View>
      </View>
    </Modal>
    </>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  close: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  emergency: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.errBg, borderRadius: 12, padding: 10 },
});

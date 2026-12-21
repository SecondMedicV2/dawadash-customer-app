import React, { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Btn, Icon, notify, Text, TextInput } from '../ui';
import { C, F } from '../theme';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { useRequireLogin } from '../useRequireLogin';

export function AskPharmacistModal({ visible, onClose, orderId = null, itemId = null, itemName = null, storeId = null }) {
  const { askPharmacist, selectedRetailer } = useApp();
  const { t } = useTranslation();
  const requireLogin = useRequireLogin();
  const [questionText, setQuestionText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    const clean = questionText.trim();
    if (clean.length < 5) {
      setErr('Please enter at least 5 characters.');
      return;
    }
    if (!requireLogin('Log in to ask a licensed pharmacist.')) {
      onClose?.();
      return;
    }
    setErr('');
    setBusy(true);
    try {
      await askPharmacist({
        storeId: storeId || selectedRetailer?.id || null,
        orderId,
        itemId,
        itemName,
        questionText: clean,
      });
      setQuestionText('');
      notify(t('pharmacistTitle'), 'Your question was sent. See replies under Profile → My questions.');
      onClose?.();
    } catch (e) {
      setErr(e?.message || 'Could not send question. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const callPharmacy = () => {
    const phone = selectedRetailer?.phone;
    if (!phone) {
      notify('Pharmacy phone unavailable', 'Select a verified pharmacy to see its calling number.');
      return;
    }
    Linking.openURL(`tel:${String(phone).replace(/\s+/g, '')}`).catch(() => notify('Call unavailable', phone));
  };

  return (
    <Modal visible={Boolean(visible)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.hdr}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Icon name="stethoscope" size={22} color={C.primaryDark} />
              <Text style={{ fontSize: 18, fontFamily: F.h7, color: C.text }}>{t('pharmacistTitle')}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('close')}
              onPress={onClose}
              style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="close" size={22} color={C.text2} />
            </Pressable>
          </View>

          <View style={s.emergency}>
            <Icon name="alert-circle-outline" size={18} color={C.errText} />
            <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: C.errText }}>
              {t('pharmacistEmergency')}
            </Text>
          </View>

          <Text style={{ fontSize: 12, color: C.text2, lineHeight: 18 }}>
            {t('pharmacistHoursOnline')}
          </Text>
          <Text style={{ fontSize: 12, color: C.muted, lineHeight: 17 }}>
            {t('pharmacistNoAi')}
          </Text>

          <View style={s.callRow}>
            <Icon name="phone-outline" size={18} color={C.primaryDark} />
            <Text style={{ flex: 1, fontSize: 12, color: C.text2 }}>
              {selectedRetailer?.pharmacyName || 'Selected pharmacy'}{selectedRetailer?.phone ? ` · ${selectedRetailer.phone}` : ''}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Call pharmacy" onPress={callPharmacy} style={s.callBtn}>
              <Icon name="phone-outline" size={15} color={C.white} />
              <Text style={{ color: C.white, fontSize: 12, fontWeight: '700' }}>Call</Text>
            </Pressable>
          </View>

          {itemName ? (
            <View style={s.refPill}>
              <Icon name="pill" size={15} color={C.primaryDark} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryDark }} numberOfLines={1}>
                {itemName}
              </Text>
            </View>
          ) : null}

          <TextInput
            value={questionText}
            onChangeText={setQuestionText}
            placeholder={t('pharmacistPlaceholder')}
            placeholderTextColor={C.muted}
            multiline
            numberOfLines={4}
            accessibilityLabel={t('pharmacistTitle')}
            style={s.input}
          />
          {err ? <Text style={{ fontSize: 12, color: C.errText, fontWeight: '600' }}>{err}</Text> : null}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn variant="soft" title={t('cancel')} onPress={onClose} style={{ flex: 1, minHeight: 48 }} />
            <Btn title={busy ? t('loading') : t('pharmacistSend')} disabled={busy} onPress={() => { void submit(); }} style={{ flex: 1.5, minHeight: 48 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  hdr: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  emergency: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.errBg, borderRadius: 12, padding: 10 },
  callRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.highlight, borderRadius: 10, padding: 8 },
  callBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.primaryDark, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  refPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.teal50, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, alignSelf: 'flex-start' },
  input: {
    backgroundColor: C.highlight, borderRadius: 12, borderWidth: 1, borderColor: C.border,
    padding: 12, minHeight: 96, fontSize: 14, color: C.text, textAlignVertical: 'top',
  },
});

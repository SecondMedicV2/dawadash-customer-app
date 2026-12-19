import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from '../ui';
import { C } from '../theme';
import { useTranslation } from '../i18n';

export function OfflineBanner({ onRetry }) {
  const { t } = useTranslation();
  return (
    <View style={s.bar} accessibilityRole="alert">
      <Icon name="wifi-off" size={18} color={C.warnText} />
      <Text style={s.txt}>{t('offlineBanner')}</Text>
      {onRetry ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('retry')} onPress={onRetry} style={s.btn}>
          <Text style={s.btnTxt}>{t('retry')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function SkeletonCard() {
  return (
    <View style={s.skel} accessibilityLabel="Loading item">
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={[s.block, { width: 56, height: 56, borderRadius: 14 }]} />
        <View style={{ flex: 1, gap: 8 }}>
          <View style={[s.block, { width: '50%', height: 12 }]} />
          <View style={[s.block, { width: '85%', height: 18 }]} />
          <View style={[s.block, { width: '65%', height: 12 }]} />
        </View>
      </View>
      <View style={[s.block, { width: '40%', height: 22, marginTop: 12 }]} />
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: C.warnBg, paddingHorizontal: 14, paddingVertical: 10,
    borderBottomWidth: 1, borderColor: C.warn,
  },
  txt: { flex: 1, fontSize: 12, fontWeight: '600', color: C.warnText },
  btn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: C.white, minHeight: 36, justifyContent: 'center' },
  btnTxt: { fontSize: 12, fontWeight: '700', color: C.warnText },
  skel: {
    backgroundColor: C.white, borderRadius: 18, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: C.border,
  },
  block: { backgroundColor: C.input, borderRadius: 6 },
});

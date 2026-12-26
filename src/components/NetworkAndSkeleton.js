import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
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

/** A grey shape the size of what is coming, so nothing moves when it arrives. */
export const Bone = ({ style }) => <View style={[s.block, style]} />;

/** The outline of a row of product tiles in the catalogue. */
export function SkeletonTiles({ perRow }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }} accessibilityLabel="Loading products">
      {Array.from({ length: perRow }, (_, i) => (
        <View key={i} style={[s.skel, { flex: 1, minWidth: 0, padding: 12, gap: 8, marginBottom: 0 }]}>
          <Bone style={{ height: 96, borderRadius: 14 }} />
          <Bone style={{ width: 64, height: 22, borderRadius: 11 }} />
          <View style={{ height: 38, gap: 6 }}><Bone style={{ height: 14 }} /><Bone style={{ width: '60%', height: 14 }} /></View>
          <Bone style={{ width: '45%', height: 12 }} />
          <Bone style={{ width: '55%', height: 20, marginBottom: 16 }} />
          <Bone style={{ height: 44, borderRadius: 12 }} />
        </View>
      ))}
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
  block: {
    backgroundColor: C.input,
    borderRadius: 6,
    ...(Platform.OS === 'web' ? { animationKeyframes: { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.5 } }, animationDuration: '1.4s', animationIterationCount: 'infinite' } : null),
  },
});

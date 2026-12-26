import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, shadow } from '../theme';
import { Icon, Text } from '../ui';
import { useTranslation } from '../i18n';

// Shared touch feedback for the home actions, respecting reduced-motion settings.
function CareAction({ label, onPress, style, children }) {
  const [scale] = useState(() => new Animated.Value(1));
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduceMotion(value);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { mounted = false; subscription.remove(); scale.stopAnimation(); };
  }, [scale]);
  const animate = (value) => {
    if (reduceMotion) { scale.setValue(1); return; }
    Animated.timing(scale, {
      toValue: value, duration: 120, useNativeDriver: Platform.OS !== 'web',
    }).start();
  };
  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
        onPressIn={() => animate(0.96)} onPressOut={() => animate(1)}
        style={({ pressed, hovered }) => [s.actionInner, hovered && s.hover, pressed && { opacity: 0.9 }]}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

function CareKitArt() {
  return (
    <View style={s.art} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={s.orbit} />
      <View style={s.orbitInner} />
      <View style={s.bag}>
        <View style={s.handle} />
        <LinearGradient colors={['#F0FFF6', '#A4E4C8']} style={s.bagBody}>
          <View style={s.crossH} /><View style={s.crossV} />
        </LinearGradient>
      </View>
      <View style={s.capsule}><View style={s.capsuleHalf} /></View>
      <View style={s.sparkle}><View style={s.sparkH} /><View style={s.sparkV} /></View>
    </View>
  );
}

const copy = {
  en: { eyebrow: 'NEIGHBOURHOOD CARE', title: 'Care, delivered', subtitle: 'Find medicines from verified pharmacies', quick: 'Quick actions', labs: 'Lab tests', orders: 'My orders', refills: 'Refills' },
  hi: { eyebrow: 'आपके आस-पास की देखभाल', title: 'देखभाल आपके द्वार', subtitle: 'सत्यापित फ़ार्मेसी से दवाएँ खोजें', quick: 'त्वरित सेवाएँ', labs: 'लैब टेस्ट', orders: 'मेरे ऑर्डर', refills: 'रिफिल' },
};

export function CareHomeIntro({ navigation }) {
  const { language, t } = useTranslation();
  const words = copy[language] || copy.en;
  const actions = [
    { label: words.labs, icon: 'flask-outline', bg: '#DDF4E8', color: '#00685F', route: 'Lab Tests' },
    { label: words.orders, icon: 'clipboard-text-outline', bg: '#E7EDFA', color: '#405F98', route: 'Orders' },
    { label: words.refills, icon: 'calendar-refresh-outline', bg: '#FBEEDB', color: '#855719', route: 'Refills' },
  ];
  return (
    <View style={s.wrap}>
      <LinearGradient colors={['#00554F', '#087D70']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <CareKitArt />
        <View style={s.heroCopy}>
          <View style={s.eyebrow}><Text style={s.eyebrowText}>{words.eyebrow}</Text></View>
          <Text accessibilityRole="header" style={s.title}>{words.title}</Text>
          <Text style={s.subtitle}>{words.subtitle}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('uploadPrescription')}
          onPress={() => navigation.navigate('Scanner')}
          style={({ pressed, hovered }) => [s.upload, hovered && { backgroundColor: '#FFFFFF' }, pressed && { opacity: 0.78 }]}>
          <Icon name="file-upload-outline" size={17} color="#004C45" />
          <Text style={s.uploadText}>{t('uploadPrescription')}</Text>
          <Icon name="chevron-right" size={16} color="#004C45" />
        </Pressable>
      </LinearGradient>
      <Text accessibilityRole="header" style={s.heading}>{words.quick}</Text>
      <View style={s.actions}>
        {actions.map((action) => (
          <CareAction key={action.route} label={action.label} onPress={() => navigation.navigate(action.route)} style={s.action}>
            <View style={[s.icon, { backgroundColor: action.bg }]}>
              <Icon name={action.icon} size={21} color={action.color} />
            </View>
            <Text style={s.actionText}>{action.label}</Text>
          </CareAction>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: 20 },
  hero: { borderRadius: 24, padding: 16, overflow: 'hidden', minHeight: 184, justifyContent: 'space-between', gap: 12 },
  heroCopy: { width: '68%', gap: 4 },
  eyebrow: { alignSelf: 'flex-start', backgroundColor: '#147E70', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  eyebrowText: { color: '#D0F8E2', fontSize: 10, fontWeight: '800' },
  title: { color: C.white, fontSize: 25, fontWeight: '800', marginTop: 3 },
  subtitle: { color: '#D3F4E4', fontSize: 13, lineHeight: 18 },
  upload: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 38, paddingHorizontal: 12, borderRadius: 22, backgroundColor: '#CEF5DF' },
  uploadText: { color: '#004C45', fontSize: 13, fontWeight: '700' },
  art: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '31%', maxWidth: 150, overflow: 'hidden' },
  orbit: { position: 'absolute', width: 155, height: 155, borderRadius: 78, backgroundColor: '#128575', top: -25, right: -35 },
  orbitInner: { position: 'absolute', width: 110, height: 110, borderRadius: 55, borderWidth: 1, borderColor: '#46A18C', top: -2, right: -15 },
  bag: { position: 'absolute', top: 45, right: '12%', width: '71%', height: 76, transform: [{ rotate: '9deg' }] },
  handle: { position: 'absolute', top: -8, left: '28%', width: '44%', height: 22, borderWidth: 5, borderColor: '#A9E2C8', borderRadius: 8 },
  bagBody: { flex: 1, marginTop: 7, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  crossH: { position: 'absolute', width: '48%', height: 10, backgroundColor: '#007367', borderRadius: 3 },
  crossV: { position: 'absolute', width: 10, height: 34, backgroundColor: '#007367', borderRadius: 3 },
  capsule: { position: 'absolute', top: 132, right: '45%', width: 26, height: 11, borderRadius: 6, backgroundColor: '#A7E9C8', overflow: 'hidden', transform: [{ rotate: '-25deg' }] },
  capsuleHalf: { position: 'absolute', right: 0, width: '50%', height: '100%', backgroundColor: '#F3FFF7' },
  sparkle: { position: 'absolute', right: '8%', top: 25, width: 12, height: 12, alignItems: 'center', justifyContent: 'center' },
  sparkH: { position: 'absolute', width: 12, height: 2, backgroundColor: '#B9EED6', borderRadius: 2 },
  sparkV: { position: 'absolute', width: 2, height: 12, backgroundColor: '#B9EED6', borderRadius: 2 },
  heading: { color: C.text, fontSize: 19, fontWeight: '800', marginTop: 18, marginBottom: 10 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, borderRadius: 17, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, ...shadow },
  actionInner: { padding: 10, minHeight: 88, borderRadius: 17, justifyContent: 'space-between', gap: 8 },
  hover: { backgroundColor: '#F0FAF5' },
  icon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: C.text, fontSize: 13, fontWeight: '700' },
});

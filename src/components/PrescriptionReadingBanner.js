import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { C } from '../theme';
import { Icon, Text } from '../ui';
import { useApp } from '../store';

/** Shown on every tab while a saved prescription is read, and until the customer has looked at the result. */
export function PrescriptionReadingBanner() {
  const { prescriptionReading: rx } = useApp();
  const navigation = useNavigation();
  if (!rx || rx.accepted) return null;
  const found = rx.result?.items?.length || 0;
  const waiting = { sending: 'Prescription attached. Sending it…', reading: 'Prescription saved. Finding your medicines…' }[rx.status];
  const failed = rx.status === 'failed';
  const text = waiting || (failed ? 'Your prescription was not sent. Tap to try again.' : found ? `We found ${found} medicine${found > 1 ? 's' : ''} on your prescription. Tap to check.` : 'We could not read your prescription. Tap to see what to do.');
  return (
    <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Scanner', { review: true })} style={s.bar}>
      {waiting ? <ActivityIndicator size="small" color={C.primaryDark} /> : <Icon name={found ? 'file-document-check-outline' : 'alert-circle-outline'} size={18} color={C.primaryDark} />}
      <Text style={s.text}>{text}</Text>
      <Icon name="chevron-right" size={18} color={C.primaryDark} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: C.mint },
  text: { flex: 1, fontSize: 13, fontWeight: '700', color: C.primaryDark },
});

import React from 'react';
import { View } from 'react-native';
import { Badge, Text } from '../ui';
import { C } from '../theme';

export function DemoBanner({ children }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.warnBg, borderBottomWidth: 1, borderColor: C.warn, paddingHorizontal: 16, paddingVertical: 8 }}>
      <Badge text="DEMO" tone="warn" />
      <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: C.warnText }}>
        {children || 'Seeded demo data. No real lab, subscription, or payment actions.'}
      </Text>
    </View>
  );
}
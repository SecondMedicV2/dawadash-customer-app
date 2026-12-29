import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { Icon, Text } from '../ui';

/** The "Sort by" button and its list of choices. options: [[key, label]]; the first one is the normal order. */
export function SortMenu({ title, options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const current = options.find(([key]) => key === value) || options[0];
  const changed = current !== options[0];
  const close = () => setOpen(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${current[1]}`} onPress={() => setOpen(true)} style={[s.button, changed && s.changed]}>
        <Icon name="sort" size={18} color={C.primaryDark} />
        <Text numberOfLines={1} style={s.buttonText}>{title}: {current[1]}</Text>
        <Icon name="chevron-down" size={18} color={C.primaryDark} />
      </Pressable>
      {open && (
        <Modal visible transparent animationType="slide" onRequestClose={close}>
          <View style={s.backdrop}>
            <Pressable accessibilityLabel="Close" onPress={close} style={StyleSheet.absoluteFill} />
            <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <View style={s.head}>
                <Text accessibilityRole="header" style={{ flex: 1, fontSize: 18, fontWeight: '800' }}>{title}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={s.close}><Icon name="close" size={22} color={C.text2} /></Pressable>
              </View>
              <View accessibilityRole="radiogroup">
                {options.map((option) => {
                  const on = option === current;
                  return (
                    <Pressable key={option[0]} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { onChange(option[0]); close(); }} style={s.option}>
                      <Text style={{ flex: 1, fontSize: 15, fontWeight: on ? '800' : '600', color: on ? C.primaryDark : C.text }}>{option[1]}</Text>
                      {on && <Icon name="check" size={20} color={C.primaryDark} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const s = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 44, maxWidth: '100%', paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.white },
  changed: { borderColor: C.primaryDark, backgroundColor: C.teal50 },
  buttonText: { flexShrink: 1, fontSize: 13, fontWeight: '700', color: C.primaryDark },
  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { width: '100%', maxWidth: 560, backgroundColor: C.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, borderTopWidth: 1, borderColor: C.border },
});

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Btn, Icon, Text, TextInput } from '../ui';
import { C } from '../theme';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { when } from '../orderDetails.mjs';

const POLL_MS = 8000; // in case the live channel is down

/**
 * The customer and the pharmacy write to each other about one order or, before there is an order, about the cart (storeId).
 * refreshKey: changes when the order was reloaded.
 */
export function OrderChat({ visible, onClose, order = null, storeId = null, storeName, refreshKey }) {
  const app = useApp();
  const fetchChat = order ? app.fetchOrderChat : app.fetchStoreChat;
  const sendMessage = order ? app.sendOrderMessage : app.sendStoreMessage;
  const { t } = useTranslation();
  const [chat, setChat] = useState(null); // { open, messages }
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scroller = useRef(null);
  const chatId = order?.id || storeId;

  const load = useCallback(async () => {
    try {
      setChat(await fetchChat(chatId));
      setError('');
    } catch (err) {
      setError(err?.message || 'Could not load the chat.');
    }
  }, [fetchChat, chatId]);

  useEffect(() => {
    if (!visible) return undefined;
    const refresh = () => { if (globalThis.document?.visibilityState !== 'hidden') void load(); };
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [visible, load, refreshKey]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await sendMessage(chatId, text);
      setDraft('');
      await load();
    } catch (err) {
      setError(err?.message || 'Your message was not sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const messages = chat?.messages || [];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '800' }}>{storeName || 'Pharmacy'}</Text>
              <Text style={{ fontSize: 12, color: C.text2 }}>{order ? `Order ${order.orderNumber}` : t('chatPharmacist')}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close chat" onPress={onClose} style={s.close}>
              <Icon name="close" size={22} color={C.text2} />
            </Pressable>
          </View>
          <Text style={{ fontSize: 12, fontWeight: '700', color: C.errText }}>{t('pharmacistEmergency')}</Text>

          <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}
            onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
            {!chat && !error ? <Text style={s.note}>{t('loading')}</Text> : null}
            {chat?.open && !messages.length ? <Text style={s.note}>{order ? 'Ask the pharmacy anything about this order. They reply here.' : 'Ask the pharmacist anything about your medicines. They reply here.'}</Text> : null}
            {messages.map((m) => {
              const mine = m.sender === 'CUSTOMER';
              return (
                <View key={m.id} style={[s.bubble, mine ? s.mine : s.theirs]}>
                  <Text style={{ fontSize: 14, color: mine ? C.white : C.text }}>{m.body}</Text>
                  <Text style={{ fontSize: 11, marginTop: 2, color: mine ? C.mint : C.text2 }}>
                    {mine ? '' : 'Pharmacy · '}{when(m.createdAt)}{mine && m.readAt ? ' · Seen' : ''}
                  </Text>
                </View>
              );
            })}
          </ScrollView>

          {error ? <Text style={{ fontSize: 12, color: C.errText, fontWeight: '600' }}>{error}</Text> : null}
          {chat && !chat.open ? <Text style={s.note}>This order is finished, so its chat is closed. Please call the pharmacy.</Text> : (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              <TextInput value={draft} onChangeText={setDraft} maxLength={2000} multiline accessibilityLabel="Message" placeholder="Write a message"
                placeholderTextColor={C.muted} style={s.input} />
              <Btn title={sending ? 'Sending…' : 'Send'} disabled={sending || !draft.trim()} onPress={send} style={{ minHeight: 46 }} />
            </View>
          )}
          {chat?.open ? <Text style={{ fontSize: 11, color: C.text2 }}>{order ? 'This chat closes 24 hours after the order ends.' : 'When you order, this chat goes on in your order.'}</Text> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { height: '88%', backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  close: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  note: { fontSize: 13, color: C.text2, textAlign: 'center', paddingVertical: 12 },
  bubble: { maxWidth: '82%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  mine: { alignSelf: 'flex-end', backgroundColor: C.primaryDark, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: C.teal50, borderBottomLeftRadius: 4 },
  input: { flex: 1, backgroundColor: C.highlight, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, paddingVertical: 10, minHeight: 46, maxHeight: 120, fontSize: 14, color: C.text },
});

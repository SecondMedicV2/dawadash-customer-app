import React, { useEffect, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Btn, Card, Icon, notify, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { C, F } from '../theme';
import { supabase } from '../supabaseClient';
import { getLoginAccount, passwordProblem, savePassword, takePasswordOffer } from '../accountPassword.mjs';

const input = {
  backgroundColor: C.highlight, borderRadius: 12, borderWidth: 1, borderColor: C.border,
  paddingHorizontal: 14, height: 46, fontSize: 15, color: C.text,
};

/** New password for the email the person is signed in with. */
function PasswordForm({ account, onSaved }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const problem = passwordProblem(password, repeat);
    setErr(problem || '');
    if (problem) return;
    setBusy(true);
    try {
      await savePassword(supabase.auth, password);
      notify(t('passwordSaved'), t('passwordSavedBody', { email: account.email }));
      onSaved();
    } catch (e) {
      setErr(e?.message || String(e));
    } finally {
      setBusy(false);
    }
  };

  const field = (label, value, onChangeText) => (
    <TextInput
      value={value} onChangeText={onChangeText} placeholder={label} accessibilityLabel={label}
      secureTextEntry autoCapitalize="none" autoComplete="new-password" placeholderTextColor={C.muted} style={input}
    />
  );

  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontSize: 13, color: C.text2 }}>{t('passwordFor', { email: account.email })}</Text>
      {field(t('newPassword'), password, setPassword)}
      {field(t('repeatPassword'), repeat, setRepeat)}
      {err ? <Text accessibilityRole="alert" style={{ fontSize: 13, color: C.errText }}>{err}</Text> : null}
      <Btn title={t(account.hasPassword ? 'changePassword' : 'createPassword')} disabled={busy} onPress={save} />
    </View>
  );
}

/** Profile: create or change the password of the signed-in email. */
export function PasswordCard() {
  const { t } = useTranslation();
  const [account, setAccount] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    getLoginAccount(supabase.auth).then(setAccount).catch(() => undefined);
  }, []);

  if (!account) return null;
  return (
    <Card style={{ gap: 10 }}>
      <Text style={{ fontSize: 15, fontWeight: '700' }}>{t('passwordTitle')}</Text>
      {open ? (
        <PasswordForm account={account} onSaved={() => { setAccount({ ...account, hasPassword: true }); setOpen(false); }} />
      ) : (
        <>
          <Text style={{ fontSize: 13, color: C.text2 }}>{t(account.hasPassword ? 'passwordHelpChange' : 'passwordHelpCreate')}</Text>
          <Btn small variant="outline" icon="lock-outline" title={t(account.hasPassword ? 'changePassword' : 'createPassword')} onPress={() => setOpen(true)} />
        </>
      )}
    </Card>
  );
}

/** Once after a Google sign-in, when the calling number is already saved: offer to create a password. */
export function CreatePasswordOverlay() {
  const { t } = useTranslation();
  const { user } = useApp();
  const [account, setAccount] = useState(null);
  const userId = user && /^\d{10}$/.test(String(user.rawPhone || '')) ? user.id : null;

  useEffect(() => {
    if (!userId || !takePasswordOffer()) return;
    getLoginAccount(supabase.auth)
      .then((found) => { if (found && !found.hasPassword) setAccount({ ...found, userId }); })
      .catch(() => undefined);
  }, [userId]);

  if (!account || account.userId !== userId) return null; // logged out meanwhile
  const close = () => setAccount(null);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: C.white, borderRadius: 20, padding: 22, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="lock-outline" size={24} color={C.primaryDark} />
            <Text style={{ fontSize: 18, fontFamily: F.h7, color: C.text }}>{t('createPassword')}</Text>
          </View>
          <Text style={{ fontSize: 13, color: C.text2, lineHeight: 19 }}>{t('passwordHelpCreate')}</Text>
          <PasswordForm account={account} onSaved={close} />
          <Pressable accessibilityRole="button" onPress={close} style={{ alignItems: 'center', padding: 8 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: C.text2 }}>{t('passwordLater')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

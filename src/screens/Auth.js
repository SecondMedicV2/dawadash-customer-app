import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BrandMark, Btn, Icon, notify, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { BRAND, C, shadow2 } from '../theme';

const Trust = ({ icon, text, tint }) => (
  <View style={s.trust}>
    <View style={[s.trustIc, { backgroundColor: tint }]}><Icon name={icon} size={20} color={C.primaryDark} /></View>
    <Text style={{ textAlign: 'center', fontSize: 12, fontWeight: '600', color: C.text2 }}>{text}</Text>
  </View>
);

export function LoginScreen({ navigation, route }) {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useApp();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const reason = route?.params?.reason;

  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
  const validPassword = password.length >= 6;
  const validSignupPhone = cleanPhone.length === 10;

  const submitEmailAuth = async () => {
    if (busy) return; // Enter can be pressed twice
    if (!validEmail) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    if (!validPassword) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMsg('Enter your full name.');
      return;
    }
    if (mode === 'signup' && !validSignupPhone) {
      setErrorMsg('Enter a valid 10-digit calling phone number.');
      return;
    }
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const res = await signUpWithEmail({ email: cleanEmail, password, fullName: fullName.trim(), phone: cleanPhone });
        if (res?.needsConfirmation) {
          setInfoMsg('Check your email to confirm your account, then sign in.');
          setMode('signin');
          return;
        }
      } else {
        await signInWithEmail({ email: cleanEmail, password });
      }
      navigation.popTo('Main');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not start Google sign-in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.highlight }} contentContainerStyle={{ padding: 16, paddingTop: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <BrandMark size={72} iconSize={34} />
        <Text style={{ fontSize: 28, fontWeight: '800', marginTop: 12 }}>{BRAND.brand.name}</Text>
        <Text style={{ fontSize: 14, color: C.text2, marginTop: 2, textAlign: 'center' }}>{BRAND.brand.disclaimers.demoSignIn}</Text>
      </View>

      {reason ? (
        <View style={s.reason}>
          <Icon name="lock-outline" size={18} color={C.primaryDark} />
          <Text style={{ flex: 1, marginLeft: 8, fontWeight: '600', fontSize: 13 }}>{reason}</Text>
        </View>
      ) : null}

      <View style={s.card}>
        <View style={s.modeRow}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'signin' }}
            onPress={() => { setMode('signin'); setErrorMsg(''); }}
            style={[s.modeTab, mode === 'signin' && s.modeTabOn]}
          >
            <Text style={[s.modeText, mode === 'signin' && s.modeTextOn]}>Sign In</Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'signup' }}
            onPress={() => { setMode('signup'); setErrorMsg(''); }}
            style={[s.modeTab, mode === 'signup' && s.modeTabOn]}
          >
            <Text style={[s.modeText, mode === 'signup' && s.modeTextOn]}>Create Account</Text>
          </Pressable>
        </View>

        {mode === 'signup' && (
          <>
            <Text style={s.lbl}>FULL NAME</Text>
            <View style={s.input}>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Your full name"
                style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }}
                placeholderTextColor={C.muted}
              />
            </View>
            <Text style={s.lbl}>CALLING PHONE NUMBER (10 DIGITS)</Text>
            <View style={s.input}>
              <Icon name="phone-outline" size={18} color={C.muted} />
              <TextInput
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                placeholder="e.g. 9876543210 (for order calls)"
                keyboardType="phone-pad"
                maxLength={10}
                style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }}
                placeholderTextColor={C.muted}
              />
            </View>
          </>
        )}

        <Text style={s.lbl}>EMAIL ADDRESS</Text>
        <View style={s.input}>
          <Icon name="email-outline" size={18} color={C.muted} />
          <TextInput
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={() => { void submitEmailAuth(); }}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }}
            placeholderTextColor={C.muted}
          />
        </View>

        <Text style={s.lbl}>PASSWORD</Text>
        <View style={s.input}>
          <Icon name="lock-outline" size={18} color={C.muted} />
          <TextInput
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={() => { void submitEmailAuth(); }}
            placeholder="Minimum 6 characters"
            secureTextEntry
            autoCapitalize="none"
            style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }}
            placeholderTextColor={C.muted}
          />
        </View>

        {errorMsg ? (
          <View style={s.errBox}>
            <Icon name="alert-circle-outline" size={16} color={C.errText} />
            <Text style={{ flex: 1, fontSize: 12, color: C.errText, fontWeight: '600' }}>{errorMsg}</Text>
          </View>
        ) : null}

        {infoMsg ? (
          <View style={s.infoBox}>
            <Icon name="check-circle-outline" size={16} color={C.primaryDark} />
            <Text style={{ flex: 1, fontSize: 12, color: C.primaryDark, fontWeight: '600' }}>{infoMsg}</Text>
          </View>
        ) : null}

        <Btn
          title={busy ? 'Signing in…' : mode === 'signup' ? 'Create Account' : BRAND.brand.disclaimers.demoSignInAction}
          icon="arrow-right"
          disabled={!validEmail || !validPassword || busy}
          onPress={() => { void submitEmailAuth(); }}
          style={{ height: 52 }}
        />

        <View style={s.orRow}>
          <View style={s.orLine} />
          <Text style={{ fontSize: 12, fontWeight: '700', color: C.muted }}>OR</Text>
          <View style={s.orLine} />
        </View>

        <Btn
          title="Continue with Google"
          icon="google"
          variant="secondary"
          disabled={busy}
          onPress={() => { void handleGoogle(); }}
          style={{ height: 48 }}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        <Trust icon="store-check-outline" text="Verified pharmacies" tint={C.mint} />
        <Trust icon="autorenew" text="Prescription refills" tint={C.softMint} />
        <Trust icon="cash" text="Cash on delivery & online" tint={C.teal50} />
      </View>

      <Pressable accessibilityRole="button" onPress={() => navigation.popTo('Main')} style={s.browse}>
        <Text style={{ fontWeight: '700', color: C.primaryDark }}>Continue browsing without logging in</Text>
      </Pressable>
    </ScrollView>
  );
}

export function OtpScreen({ navigation }) {
  React.useEffect(() => {
    notify('Email sign-in', BRAND.brand.disclaimers.demoOtpNotice);
    navigation.replace('Login');
  }, [navigation]);
  return null;
}

const s = StyleSheet.create({
  reason: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.mint, borderRadius: 14, padding: 12, marginBottom: 14 },
  card: { backgroundColor: C.white, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: C.border, ...shadow2 },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  modeTab: { flex: 1, height: 40, borderRadius: 12, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', backgroundColor: C.highlight },
  modeTabOn: { backgroundColor: C.mint, borderColor: C.primary },
  modeText: { fontSize: 13, fontWeight: '700', color: C.text2 },
  modeTextOn: { color: C.primaryDark },
  browse: { alignItems: 'center', alignSelf: 'center', marginTop: 10, paddingVertical: 10, paddingHorizontal: 16 },
  lbl: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, color: C.text2, marginBottom: 6 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.input, borderRadius: 14, paddingHorizontal: 14, height: 50, marginBottom: 14 },
  errBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.errBg, borderRadius: 12, padding: 10, marginBottom: 14 },
  infoBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.teal50, borderRadius: 12, padding: 10, marginBottom: 14 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  orLine: { flex: 1, height: 1, backgroundColor: C.border },
  trust: { flex: 1, backgroundColor: C.trust, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center', gap: 8 },
  trustIc: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});

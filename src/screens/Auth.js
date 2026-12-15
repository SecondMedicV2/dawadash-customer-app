import React, { useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Badge, BrandMark, Btn, Icon, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { BRAND, C, shadow2 } from '../theme';

const Trust = ({ icon, text, tint }) => (
  <View style={s.trust}>
    <View style={[s.trustIc, { backgroundColor: tint }]}><Icon name={icon} size={20} color={C.primaryDark} /></View>
    <Text style={{ textAlign: 'center', fontSize: 12, fontWeight: '600', color: C.text2 }}>{text}</Text>
  </View>
);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// SM-ERP sign-in (EXPO_PUBLIC_DATA_SOURCE=erp): Google, or a code sent by email. No passwords.
function ErpLoginScreen({ navigation, route }) {
  const { sendEmailCode, signInWithGoogle, signInOptions } = useApp();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const reason = route?.params?.reason;
  const validEmail = EMAIL_RE.test(email.trim());

  const sendCode = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const address = email.trim().toLowerCase();
      await sendEmailCode(address);
      navigation.navigate('Otp', { email: address });
    } catch (err) {
      setErrorMsg(err?.message || 'Could not send the code. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const google = () => {
    setErrorMsg('');
    try {
      signInWithGoogle();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not open Google sign-in.');
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.highlight }} contentContainerStyle={{ padding: 16, paddingTop: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <BrandMark size={72} iconSize={34} />
        <Text style={{ fontSize: 28, fontWeight: '800', marginTop: 12 }}>{BRAND.brand.name}</Text>
        <Text style={{ fontSize: 14, color: C.text2, marginTop: 2 }}>Verified pharmacies · Lucknow</Text>
      </View>

      {reason ? (
        <View style={s.reason}>
          <Icon name="lock-outline" size={18} color={C.primaryDark} />
          <Text style={{ flex: 1, marginLeft: 8, fontWeight: '600', fontSize: 13 }}>{reason}</Text>
        </View>
      ) : null}

      <View style={s.card}>
        {signInOptions?.google ? (
          <>
            <Btn title="Continue with Google" icon="google" variant="soft" disabled={busy} onPress={google} style={{ height: 52 }} />
            <View style={s.orRow}>
              <View style={s.orLine} />
              <Text style={{ fontSize: 12, color: C.muted, fontWeight: '600' }}>or</Text>
              <View style={s.orLine} />
            </View>
          </>
        ) : null}

        <Text style={s.lbl}>EMAIL</Text>
        <View style={s.input}>
          <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address"
            autoCapitalize="none" autoComplete="email" onSubmitEditing={() => { if (validEmail && !busy) void sendCode(); }}
            style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }} placeholderTextColor={C.muted} />
        </View>

        {errorMsg ? (
          <View style={s.errBox}>
            <Icon name="alert-circle-outline" size={16} color={C.errText} />
            <Text style={{ flex: 1, fontSize: 12, color: C.errText, fontWeight: '600' }}>{errorMsg}</Text>
          </View>
        ) : null}

        <Btn title={busy ? 'Please wait…' : 'Email me a code'} icon="email-outline" disabled={busy || !validEmail} onPress={sendCode} style={{ height: 52 }} />
        <Text style={{ fontSize: 12, color: C.muted, marginTop: 10, textAlign: 'center' }}>
          New here? The code also creates your account.
        </Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        <Trust icon="store-check-outline" text="Verified pharmacies" tint={C.mint} />
        <Trust icon="map-marker-radius-outline" text="Stores within 5 km" tint={C.softMint} />
        <Trust icon="cash" text="Cash on delivery" tint={C.teal50} />
      </View>

      <Pressable accessibilityRole="button" onPress={() => navigation.popTo('Main')} style={s.browse}>
        <Text style={{ fontWeight: '700', color: C.primaryDark }}>Continue browsing without logging in</Text>
      </Pressable>
    </ScrollView>
  );
}

// Checks the code from the sign-in email (6 to 8 digits, as set in Supabase; 6 on the /v1 API).
function EmailCodeScreen({ navigation, route }) {
  const { verifyEmailCode, sendEmailCode } = useApp();
  const { email, stagingOtp = null } = route.params;
  const [code, setCode] = useState(stagingOtp || '');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resent, setResent] = useState(false);

  const verify = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await verifyEmailCode({ email, code });
      navigation.popTo('Main');
    } catch (err) {
      setErrorMsg(err?.message || 'That code is wrong or has expired. Ask for a new one.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setErrorMsg('');
    try {
      await sendEmailCode(email);
      setResent(true);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not send a new code.');
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.highlight }} contentContainerStyle={{ padding: 16, paddingTop: 20 }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <View style={s.otpIc}><Icon name="email-lock-outline" size={30} color={C.primaryDark} /></View>
        <Text style={{ fontSize: 22, fontWeight: '800', marginTop: 12, textAlign: 'center' }}>{BRAND.brand.disclaimers.demoOtpTitle}</Text>
        <Text style={{ fontSize: 13, color: C.text2, textAlign: 'center', marginTop: 6 }}>
          {BRAND.brand.disclaimers.demoOtpNotice} {email}
        </Text>
      </View>

      {stagingOtp ? (
        <View style={s.stagingBanner}>
          <Badge text="VERIFICATION CODE" tone="warn" />
          <Text style={{ fontSize: 12, color: C.text2, marginTop: 6 }}>
            Email sender not connected yet. Enter code: <Text style={{ fontWeight: '800', color: C.text }}>{stagingOtp}</Text>
          </Text>
        </View>
      ) : null}

      <View style={[s.card, { backgroundColor: C.input, borderColor: C.input }]}>
        <Text style={s.lbl}>SIGN-IN CODE</Text>
        <View style={[s.input, { backgroundColor: C.white }]}>
          <TextInput value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad"
            autoComplete="one-time-code" autoFocus placeholder="6 to 8 digits" placeholderTextColor={C.muted}
            onSubmitEditing={() => { if (code.length >= 6 && !busy) void verify(); }}
            style={{ flex: 1, fontSize: 20, fontWeight: '700', letterSpacing: 4, outlineStyle: 'none' }} />
        </View>

        {errorMsg ? (
          <View style={s.errBox}>
            <Icon name="alert-circle-outline" size={16} color={C.errText} />
            <Text style={{ flex: 1, fontSize: 12, color: C.errText, fontWeight: '600' }}>{errorMsg}</Text>
          </View>
        ) : null}

        <Btn title={busy ? 'Verifying…' : BRAND.brand.disclaimers.demoOtpAction} icon="arrow-right" disabled={busy || code.length < 6} onPress={verify} style={{ height: 52 }} />
        <Pressable accessibilityRole="button" onPress={resend} style={{ alignItems: 'center', marginTop: 14 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryDark }}>{resent ? 'New code sent' : 'Send a new code'}</Text>
        </Pressable>
      </View>

      <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={s.change}>
        <Icon name="pencil-outline" size={16} color={C.primaryDark} />
        <Text style={{ color: C.primaryDark, fontWeight: '600' }}>Use another email</Text>
      </Pressable>
    </ScrollView>
  );
}

export function LoginScreen(props) {
  const { isErp } = useApp();
  return isErp ? <ErpLoginScreen {...props} /> : <EmailPasswordLoginScreen {...props} />;
}

// /v1 API sign-in: email and password, or a code sent by email. There is no mobile-number login;
// the API still keeps a mobile number on the account as a delivery contact, so registration asks for one.
function EmailPasswordLoginScreen({ navigation, route }) {
  const { loginWithPassword, registerAccount, sendEmailCode } = useApp();
  const [flow, setFlow] = useState('login'); // 'login' | 'code' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const reason = route?.params?.reason;

  const cleanEmail = email.trim().toLowerCase();
  const validEmail = EMAIL_RE.test(cleanEmail);
  const validContactPhone = /^[6-9]\d{9}$/.test(contactPhone);

  const run = async (action, fallback) => {
    setErrorMsg('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setErrorMsg(err?.message || fallback);
    } finally {
      setBusy(false);
    }
  };

  const submitPasswordLogin = () => run(async () => {
    await loginWithPassword({ identifier: cleanEmail, password });
    navigation.popTo('Main');
  }, 'Sign-in failed.');

  const submitRegister = () => run(async () => {
    await registerAccount({ phone: contactPhone, fullName: fullName.trim(), email: cleanEmail, password });
    navigation.popTo('Main');
  }, 'Registration failed.');

  const submitCodeRequest = () => run(async () => {
    const res = await sendEmailCode(cleanEmail);
    if (res?.isRegistered === false) {
      setErrorMsg('No account uses this email. Register first.');
      return;
    }
    navigation.navigate('Otp', { email: cleanEmail, stagingOtp: res?.stagingOtp || null });
  }, 'Could not send the code. Try again.');

  const canSubmit = (() => {
    if (busy || !validEmail) return false;
    if (flow === 'login') return password.length >= 6;
    if (flow === 'register') return fullName.trim().length >= 2 && validContactPhone && password.length >= 6;
    return true;
  })();

  const handlePrimaryAction = () => {
    if (flow === 'login') return void submitPasswordLogin();
    if (flow === 'register') return void submitRegister();
    return void submitCodeRequest();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.highlight }} contentContainerStyle={{ padding: 16, paddingTop: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <BrandMark size={72} iconSize={34} />
        <Text style={{ fontSize: 28, fontWeight: '800', marginTop: 12 }}>{BRAND.brand.name}</Text>
        <Text style={{ fontSize: 14, color: C.text2, marginTop: 2 }}>Verified pharmacies · Lucknow</Text>
      </View>

      {reason ? (
        <View style={s.reason}>
          <Icon name="lock-outline" size={18} color={C.primaryDark} />
          <Text style={{ flex: 1, marginLeft: 8, fontWeight: '600', fontSize: 13 }}>{reason}</Text>
        </View>
      ) : null}

      <View style={s.card}>
        <View style={s.seg}>
          {[
            ['login', 'Password'],
            ['code', 'Email code'],
            ['register', 'Register'],
          ].map(([k, l]) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: flow === k }}
              onPress={() => { setFlow(k); setErrorMsg(''); }} style={[s.segI, flow === k && s.segOn]}>
              <Text style={{ fontWeight: '700', fontSize: 13, color: flow === k ? C.text : C.muted }}>{l}</Text>
            </Pressable>
          ))}
        </View>

        {flow === 'register' && (
          <>
            <Text style={s.lbl}>FULL NAME</Text>
            <View style={s.input}>
              <TextInput value={fullName} onChangeText={setFullName} placeholder="Enter your full name"
                style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }} placeholderTextColor={C.muted} />
            </View>
          </>
        )}

        <Text style={s.lbl}>EMAIL</Text>
        <View style={s.input}>
          <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address"
            autoCapitalize="none" autoComplete="email" style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }} placeholderTextColor={C.muted} />
        </View>

        {flow === 'register' && (
          <>
            <Text style={s.lbl}>MOBILE NUMBER (FOR DELIVERY CONTACT)</Text>
            <View style={s.input}>
              <Text style={{ fontWeight: '600', fontSize: 15 }}>+91</Text>
              <View style={s.divider} />
              <TextInput value={contactPhone} onChangeText={(t) => setContactPhone(t.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile number" keyboardType="number-pad"
                style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }} placeholderTextColor={C.muted} />
            </View>
          </>
        )}

        {(flow === 'login' || flow === 'register') && (
          <>
            <Text style={s.lbl}>PASSWORD (MIN 6 CHARS)</Text>
            <View style={s.input}>
              <TextInput value={password} onChangeText={setPassword} placeholder="Enter password" secureTextEntry
                autoCapitalize="none" style={{ flex: 1, fontSize: 15, outlineStyle: 'none' }} placeholderTextColor={C.muted} />
            </View>
          </>
        )}

        {errorMsg ? (
          <View style={s.errBox}>
            <Icon name="alert-circle-outline" size={16} color={C.errText} />
            <Text style={{ flex: 1, fontSize: 12, color: C.errText, fontWeight: '600' }}>{errorMsg}</Text>
          </View>
        ) : null}

        <Btn
          title={
            busy ? 'Please wait…'
              : flow === 'login' ? 'Sign in'
                : flow === 'register' ? 'Create customer account'
                  : BRAND.brand.disclaimers.demoSignInAction
          }
          icon="arrow-right"
          disabled={!canSubmit}
          onPress={handlePrimaryAction}
          style={{ height: 52 }}
        />

        {flow === 'login' && (
          <Pressable onPress={() => { setFlow('code'); setErrorMsg(''); }} style={{ marginTop: 14 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryDark }}>Forgot password? Sign in with an email code</Text>
          </Pressable>
        )}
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

export function OtpScreen(props) {
  return <EmailCodeScreen {...props} />;
}

const s = StyleSheet.create({
  reason: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.mint, borderRadius: 14, padding: 12, marginBottom: 14 },
  card: { backgroundColor: C.white, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: C.border, ...shadow2 },
  browse: { alignItems: 'center', alignSelf: 'center', marginTop: 10, paddingVertical: 10, paddingHorizontal: 16 },
  seg: { flexDirection: 'row', backgroundColor: C.input, borderRadius: 14, padding: 4, marginBottom: 18 },
  segI: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11 },
  segOn: { backgroundColor: C.white, shadowColor: C.black, shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  lbl: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: C.text2, marginBottom: 6 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.input, borderRadius: 14, paddingHorizontal: 14, height: 50, marginBottom: 14 },
  errBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.errBg, borderRadius: 12, padding: 10, marginBottom: 14 },
  stagingBanner: { backgroundColor: C.warnBg, borderRadius: 16, borderWidth: 1, borderColor: C.warn, padding: 12, marginBottom: 14 },
  divider: { width: 1, height: 22, backgroundColor: C.border },
  trust: { flex: 1, backgroundColor: C.trust, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center', gap: 8 },
  trustIc: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  otpIc: { width: 60, height: 60, borderRadius: 18, backgroundColor: C.softMint, alignItems: 'center', justifyContent: 'center' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  orLine: { flex: 1, height: 1, backgroundColor: C.border },
  change: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20, paddingVertical: 10 },
});

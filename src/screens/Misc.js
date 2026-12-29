import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { BRAND, C, shadow2 } from '../theme';
import { Btn, Card, Icon, notify, SectionTitle, T, Text } from '../ui';
import { useApp } from '../store';
import { LiveCamera } from '../components/LiveCamera';
import { PrescriptionResult } from '../components/PrescriptionResult';
import { useRequireLogin } from '../useRequireLogin';
import { compressPrescriptionPhoto, removeTemporaryPhoto } from '../prescriptionPhoto';

const PDF_MAX_BYTES = 10 * 1024 * 1024;

const BUSY_TEXT = { uploading: 'SENDING…' };

const Corner = ({ style }) => <View style={[s.corner, style]} />;

export function ScannerScreen({ navigation, route }) {
  const { attachPrescription, retryPrescription, replaceOrderPrescription, prescriptionReading, acceptPrescriptionReading, cart, setQty, user } = useApp();
  const requireLogin = useRequireLogin();
  const [busy, setBusy] = useState(null); // null | 'picking' | 'uploading'
  // After a scan, or opened from the "we found your medicines" bar: show the prescription instead of the camera.
  const [showSaved, setShowSaved] = useState(Boolean(route.params?.review));
  const saved = showSaved && !route.params?.orderId ? prescriptionReading : null;
  const reading = saved?.result || null;
  const camera = useRef(null);
  const [live, setLive] = useState(false);
  const focused = useIsFocused();
  const window = useWindowDimensions();
  // Paper is upright: a 3:4 frame, as long as the shutter button stays on the screen.
  const frameHeight = Math.max(280, Math.min((window.width - 64) * 4 / 3, window.height - 400, 560));

  const select = async (source, pick) => {
    if (!requireLogin('Log in to scan your prescription. It is kept private to you and your pharmacy.')) return;
    setBusy('picking');
    try {
      const result = await pick();
      if (result.canceled) return;
      const asset = result.assets[0];
      if (source === 'pdf' && asset.size > PDF_MAX_BYTES) {
        notify('PDF is too large', 'Choose a PDF under 10 MB or take a photo.');
        return;
      }
      const prepare = async () => {
        if (source === 'pdf') return { file: asset.file, uri: asset.uri, mimeType: asset.mimeType };
        await new Promise((done) => { setTimeout(done, 60); }); // first show that it is attached: this keeps the phone busy
        const file = await compressPrescriptionPhoto(asset);
        removeTemporaryPhoto(asset.uri);
        return { file, mimeType: 'image/jpeg' };
      };
      const orderId = route.params?.orderId;
      if (orderId) {
        setBusy('uploading');
        await replaceOrderPrescription(orderId, { source, ...(await prepare()) });
        if (navigation.isFocused()) navigation.goBack();
        return;
      }
      attachPrescription({ source, prepare });
      setShowSaved(true);
    } catch {
      notify('Prescription not attached', 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const takePhoto = () => select('camera', async () => {
    if (live) return { assets: [await camera.current.capture()] };
    // No live picture (refused, no camera, older app): the phone's own camera.
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      notify('Camera permission needed', 'Allow camera access or choose a PDF.');
      return { canceled: true };
    }
    return ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false });
  });

  const choosePdf = () => select('pdf', () =>
    DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: false })
  );

  useEffect(() => {
    if (reading && focused) acceptPrescriptionReading();
  }, [reading, focused, acceptPrescriptionReading]);

  // The prescription stays attached to the cart. With nothing in the cart yet, choose the medicines first.
  const carryOn = () => navigation.popTo('Main', { screen: Object.values(cart).some((n) => n > 0) ? 'Cart' : 'Medicines' });
  const scanAgain = () => setShowSaved(false);

  if (saved?.status === 'failed') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
        <Card>
          <SectionTitle icon="alert-circle-outline" title="Prescription not sent" style={{ marginBottom: 6 }} />
          <T>Check your internet, then try again. You do not have to take the photo again.</T>
        </Card>
        <Btn title="Try again" icon="refresh" onPress={retryPrescription} />
        <Btn title="Scan again" icon="camera" variant="soft" onPress={scanAgain} />
      </ScrollView>
    );
  }

  if (saved && !reading) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
        <Card>
          <SectionTitle icon="check-circle-outline" title={saved.status === 'sending' ? 'Prescription attached' : 'Prescription saved'} style={{ marginBottom: 6 }} />
          <T>{saved.status === 'sending' ? 'We are sending it now. You can carry on.' : 'You do not have to wait. We are finding your medicines and will tell you when they are ready.'}</T>
        </Card>
        <Btn title="Continue with prescription" icon="arrow-right" onPress={carryOn} />
        <Btn title="Scan again" icon="camera" variant="soft" onPress={scanAgain} />
      </ScrollView>
    );
  }

  if (reading) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <PrescriptionResult reading={reading} cart={cart} setQty={setQty} customerName={user?.fullName}
          onScanAgain={scanAgain} onContinue={carryOn} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16 }}>
      <View style={s.panel}>
        <View style={s.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.white, fontSize: 18, fontWeight: '700' }}>Scan prescription</Text>
            <Text style={{ color: C.softMint, fontSize: 12, fontWeight: '600' }}>{BRAND.brand.name} Express</Text>
          </View>
          <View style={s.hint}>
            <Icon name="information-outline" size={14} color={C.softMint} />
            <Text style={{ color: C.white, fontSize: 12, flexShrink: 1 }}>Doctor signature & patient name visible</Text>
          </View>
        </View>

        <View style={[s.frame, { height: frameHeight }]}>
          {focused && route.params?.start !== 'pdf' ? <LiveCamera ref={camera} onLive={setLive} /> : null}
          <Corner style={{ top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 14 }} />
          <Corner style={{ top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 14 }} />
          <Corner style={{ bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 14 }} />
          <Corner style={{ bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 14 }} />
          {live ? null : <Icon name="file-document-outline" size={64} color={C.softMint} />}
          <View style={[s.align, live && s.alignLive]} accessibilityLiveRegion="polite"><Text style={{ color: C.white, fontSize: 13, fontWeight: '700', letterSpacing: 0.4 }}>{BUSY_TEXT[busy] || 'ALIGN PRESCRIPTION WITHIN FRAME'}</Text></View>
          {live ? null : <Text style={{ color: C.softMint, fontSize: 12, textAlign: 'center', marginTop: 10, paddingHorizontal: 12 }}>{BRAND.brand.disclaimers.prescriptionImage}</Text>}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 16 }}>
          <View style={s.modeOn}><Text style={{ color: C.white, fontSize: 13, fontWeight: '700' }}>Prescription</Text></View>
        </View>

        <View style={s.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Choose a PDF" disabled={Boolean(busy)} onPress={choosePdf} style={s.side}>
            <Icon name="file-pdf-box" size={24} color={C.white} />
            <Text style={{ color: C.white, fontSize: 12, fontWeight: '600' }}>PDF</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Take a photo" disabled={Boolean(busy)} onPress={takePhoto}
            style={({ pressed }) => [s.shutterRing, (pressed || busy) && { opacity: 0.8 }]}>
            <View style={s.shutter}><Icon name={busy ? 'timer-sand' : 'camera'} size={30} color={C.white} /></View>
          </Pressable>
          <View style={[s.side, { opacity: 0 }]} />
        </View>
      </View>

      <Text style={{ fontSize: 12, color: C.text2, textAlign: 'center', marginTop: 14 }}>
        Photograph the whole prescription in good light, or choose a PDF. It is saved at once. Google AI then finds your medicines while you carry on; a pharmacist checks them.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: C.text, borderRadius: 24, padding: 16, ...shadow2 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hint: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  frame: { marginTop: 16, overflow: 'hidden', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  corner: { position: 'absolute', width: 36, height: 36, borderColor: C.softMint },
  align: { marginTop: 14, backgroundColor: C.primaryDark, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  alignLive: { position: 'absolute', bottom: 14 },
  modeOn: { backgroundColor: C.primaryDark, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, paddingHorizontal: 12 },
  side: { width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', gap: 2 },
  shutterRing: { width: 86, height: 86, borderRadius: 43, borderWidth: 4, borderColor: C.softMint, alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 68, height: 68, borderRadius: 34, backgroundColor: C.primaryDark, alignItems: 'center', justifyContent: 'center' },
});

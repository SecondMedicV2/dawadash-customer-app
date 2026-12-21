import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Btn, Card, Icon, notify, Text, TextInput, T } from '../ui';
import { Header } from './Catalog';
import { useApp } from '../store';
import { inrPaise } from '../apiClient';
import { useRequireLogin } from '../useRequireLogin';
import { DemoBanner } from '../components/DemoBanner';
import { LAB_TESTS, CHECKUP_PACKAGES } from '../localData';
import { BRAND, C } from '../theme';

export function LabsScreen({ navigation }) {
  const {
    user, labBookings, loadLabBookings, placeLabBooking, demoMode,
  } = useApp();
  const requireLogin = useRequireLogin();
  const [tab, setTab] = useState('home');
  const [target, setTarget] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: String(user?.rawPhone || ''),
    addressLine: '',
    pincode: '',
    collectionMode: 'home',
    slot: '',
  });
  const [busy, setBusy] = useState(false);
  const [reportBooking, setReportBooking] = useState(null);

  useEffect(() => {
    void loadLabBookings().catch(() => undefined);
  }, [loadLabBookings]);

  const printReport = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      return;
    }
    notify('Report', 'Use your device share or save option for this report.');
  };

  const resetForm = () => {
    setForm({
      fullName: user?.fullName || '',
      phone: String(user?.rawPhone || ''),
      addressLine: '',
      pincode: '',
      collectionMode: 'home',
      slot: '',
    });
  };

  const openHomeBooking = (item) => {
    setTarget({ kind: 'test', id: item.id });
    resetForm();
    setBookingOpen(true);
  };

  const openPackageBooking = (item) => {
    setTarget({ kind: 'package', id: item.id });
    resetForm();
    setBookingOpen(true);
  };

  const targetItem = () => {
    if (!target) return null;
    return target.kind === 'package' ? CHECKUP_PACKAGES.find((p) => p.id === target.id) : LAB_TESTS.find((t) => t.id === target.id);
  };

  const submitBooking = async () => {
    if (!target) return;
    if (!requireLogin('Log in to book a lab test or checkup package.')) return;
    const { fullName, phone, addressLine, pincode, collectionMode, slot } = form;
    if (fullName.trim().length < 2) {
      notify('Name required', 'Enter the patient full name.');
      return;
    }
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    if (!/^\d{10}$/.test(cleanPhone)) {
      notify('Phone required', 'Enter a 10-digit calling phone number.');
      return;
    }
    if (collectionMode === 'home') {
      if (addressLine.trim().length < 4) {
        notify('Address required', 'Enter full street address, area, and pincode.');
        return;
      }
      if (!/^\d{6}$/.test(String(pincode || '').trim())) {
        notify('Pincode required', 'Enter a valid 6-digit pincode.');
        return;
      }
    }
    setBusy(true);
    try {
      const booking = await placeLabBooking({
        testId: target.kind === 'test' ? target.id : null,
        packageId: target.kind === 'package' ? target.id : null,
        collectionMode,
        customer: {
          fullName: fullName.trim(),
          phone: cleanPhone,
          addressLine: addressLine.trim(),
          pincode: String(pincode || '').trim(),
        },
        preferredSlot: slot.trim() || null,
      });
      setBookingOpen(false);
      setReportBooking(booking);
      notify('Booking confirmed', `${booking.testName || booking.packageName} booked. Your digital report is ready below.`);
    } catch (err) {
      notify('Booking failed', err?.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const statusTone = (status) => {
    if (status === 'report_ready') return 'ok';
    if (status === 'sample_collected') return 'mint';
    return 'warn';
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header />
      {demoMode ? <DemoBanner /> : null}
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 80 }}>
        <View style={{ gap: 12 }}>
          <View style={s.tabRow}>
            {[['home', 'Home collection'], ['packages', 'Checkup packages'], ['reports', 'My reports']].map(([key, label]) => (
              <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: tab === key }} onPress={() => setTab(key)} style={[s.tab, tab === key && s.tabActive]}>
                <Icon name={key === 'home' ? 'map-marker-outline' : key === 'packages' ? 'clipboard-check-outline' : 'file-document-outline'} size={18} color={tab === key ? C.primaryDark : C.muted} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: tab === key ? C.primaryDark : C.text2 }}>{label}</Text>
              </Pressable>
            ))}
          </View>

          {tab === 'home' && (
            <View>
              <Text style={{ fontSize: 18, fontWeight: '800' }}>Home sample collection</Text>
              <T style={{ fontSize: 13, color: C.text2, marginBottom: 10 }}>
                A phlebotomist visits your address. All lab partners are NABL-associated; demo results are synthetic.
              </T>
              {LAB_TESTS.map((test) => (
                <Card key={test.id} style={{ marginBottom: 10, padding: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Icon name="flask-outline" size={20} color={C.primaryDark} />
                        <Badge text={test.category} tone="soft" />
                      </View>
                      <Text style={{ fontSize: 17, fontWeight: '800', marginTop: 2 }}>{test.name}</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: C.primaryDark }}>{inrPaise(test.price * 100)}</Text>
                  </View>
                  <Text style={{ fontSize: 12, color: C.text2, marginTop: 4, lineHeight: 18 }}>
                    {test.sample} · {test.homeCollection ? 'Home collection' : 'Center collection'} · {test.duration} · Report in {test.reportTime}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <Btn title="Book home collection" icon="calendar-check-outline" onPress={() => { void openHomeBooking(test); }} style={{ flex: 1, minHeight: 46 }} />
                  </View>
                </Card>
              ))}
            </View>
          )}

          {tab === 'packages' && (
            <View>
              <Text style={{ fontSize: 18, fontWeight: '800' }}>Health checkup packages</Text>
              <T style={{ fontSize: 13, color: C.text2, marginBottom: 10 }}>
                Bundled tests with home sample collection and one digital report per package.
              </T>
              {CHECKUP_PACKAGES.map((pkg) => {
                const tests = pkg.tests.map((testId) => LAB_TESTS.find((t) => t.id === testId)?.name).filter(Boolean);
                return (
                  <Card key={pkg.id} style={{ marginBottom: 10, padding: 14 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ gap: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Icon name="clipboard-check-outline" size={20} color={C.primaryDark} />
                          <Badge text="Checkup package" tone="soft" />
                        </View>
                        <Text style={{ fontSize: 17, fontWeight: '800', marginTop: 2 }}>{pkg.name}</Text>
                      </View>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: C.primaryDark }}>{inrPaise(pkg.price * 100)}</Text>
                    </View>
                    <Text style={{ fontSize: 12, color: C.text2, marginTop: 4, lineHeight: 18 }}>
                      {tests.join(', ')} · {pkg.homeCollection ? 'Home collection' : 'Center collection'} · {pkg.duration} · Report in {pkg.reportTime}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      <Btn title="Book package" icon="calendar-check-outline" onPress={() => { void openPackageBooking(pkg); }} style={{ flex: 1, minHeight: 46 }} />
                    </View>
                  </Card>
                );
              })}
            </View>
          )}

          {tab === 'reports' && (
            <View>
              <Text style={{ fontSize: 18, fontWeight: '800' }}>Digital lab reports</Text>
              <T style={{ fontSize: 13, color: C.text2, marginBottom: 10 }}>
                Reports are available after sample collection and lab review.
              </T>
              {(labBookings || []).length === 0 ? (
                <Card style={{ alignItems: 'center', padding: 24, gap: 10 }}>
                  <Icon name="file-document-outline" size={36} color={C.text2} />
                  <Text style={{ fontSize: 16, fontWeight: '700' }}>No lab reports yet</Text>
                  <T style={{ textAlign: 'center' }}>Book a home collection or checkup package to generate a digital report.</T>
                  <Btn title="Book a lab test" icon="flask-outline" onPress={() => setTab('home')} style={{ alignSelf: 'stretch', marginTop: 4 }} />
                </Card>
              ) : (
                (labBookings || []).map((booking) => (
                  <Card key={booking.id} style={{ marginBottom: 10, padding: 14 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ gap: 6 }}>
                        <Text style={{ fontSize: 16, fontWeight: '800' }}>{booking.testName || booking.packageName || 'Lab test'}</Text>
                        <Text style={{ fontSize: 12, color: C.text2 }}>
                          {booking.collectionMode === 'home' ? 'Home collection' : 'Pharmacy center'} · {booking.customer?.phone || '—'}
                        </Text>
                        <Badge text={booking.status.replaceAll('_', ' ')} tone={statusTone(booking.status)} />
                      </View>
                    </View>
                    <Text style={{ fontSize: 12, color: C.text2, marginTop: 4 }}>
                      Collected {new Date(booking.sampleCollectedAt || booking.createdAt).toLocaleString()}
                    </Text>
                    {booking.reportReady && booking.report ? (
                      <View style={{ gap: 8, marginTop: 8 }}>
                        <Btn title="View digital report" icon="file-pdf-box-outline" onPress={() => setReportBooking(booking)} style={{ alignSelf: 'flex-start' }} />
                      </View>
                    ) : (
                      <Text style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>Sample collected. Report will appear here when ready.</Text>
                    )}
                  </Card>
                ))
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <Modal visible={bookingOpen} transparent animationType="slide" onRequestClose={() => setBookingOpen(false)}>
        <View style={s.backdrop}>
          <View style={s.sheet}>
            <View style={s.hdr}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>Book {targetItem()?.name || 'lab test'}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setBookingOpen(false)} style={s.close}>
                <Icon name="close" size={22} color={C.text2} />
              </Pressable>
            </View>
            <TextInput
              value={form.fullName}
              onChangeText={(v) => setForm((prev) => ({ ...prev, fullName: v }))}
              placeholder="Patient full name"
              placeholderTextColor={C.muted}
              style={s.input}
            />
            <TextInput
              value={form.phone}
              onChangeText={(v) => setForm((prev) => ({ ...prev, phone: v.replace(/\D/g, '').slice(0, 10) }))}
              placeholder="10-digit calling phone number"
              keyboardType="phone-pad"
              maxLength={10}
              placeholderTextColor={C.muted}
              style={s.input}
            />
            {form.collectionMode === 'home' && (
              <>
                <TextInput
                  value={form.addressLine}
                  onChangeText={(v) => setForm((prev) => ({ ...prev, addressLine: v }))}
                  placeholder="Street address, area and city"
                  placeholderTextColor={C.muted}
                  style={s.input}
                />
                <TextInput
                  value={form.pincode}
                  onChangeText={(v) => setForm((prev) => ({ ...prev, pincode: v.replace(/\D/g, '').slice(0, 6) }))}
                  placeholder="6-digit pincode"
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholderTextColor={C.muted}
                  style={s.input}
                />
              </>
            )}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Pressable accessibilityRole="button" accessibilityState={{ checked: form.collectionMode === 'home' }} onPress={() => setForm((prev) => ({ ...prev, collectionMode: 'home' }))} style={[s.modeBtn, form.collectionMode === 'home' && s.modeBtnActive]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: form.collectionMode === 'home' ? C.primaryDark : C.text2 }}>Home</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ checked: form.collectionMode === 'center' }} onPress={() => setForm((prev) => ({ ...prev, collectionMode: 'center' }))} style={[s.modeBtn, form.collectionMode === 'center' && s.modeBtnActive]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: form.collectionMode === 'center' ? C.primaryDark : C.text2 }}>Center</Text>
              </Pressable>
            </View>
            <TextInput
              value={form.slot}
              onChangeText={(v) => setForm((prev) => ({ ...prev, slot: v }))}
              placeholder="Preferred time slot (optional)"
              placeholderTextColor={C.muted}
              style={s.input}
            />
            <Text style={{ fontSize: 12, color: C.text2, marginTop: 6 }}>
              {inrPaise((targetItem()?.price || 0) * 100)} — Pay on delivery unless your pharmacy requires pre-payment.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Btn variant="soft" title="Cancel" onPress={() => setBookingOpen(false)} style={{ flex: 1, minHeight: 48 }} />
              <Btn title={busy ? 'Booking…' : 'Confirm booking'} disabled={busy} onPress={() => { void submitBooking(); }} style={{ flex: 1.5, minHeight: 48 }} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(reportBooking)} transparent animationType="slide" onRequestClose={() => setReportBooking(null)}>
        <View style={s.backdrop}>
          <View style={s.sheet}>
            <View style={s.hdr}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>Digital report</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setReportBooking(null)} style={s.close}>
                <Icon name="close" size={22} color={C.text2} />
              </Pressable>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 16, fontWeight: '800' }}>{reportBooking?.testName || reportBooking?.packageName || 'Report'}</Text>
              <Text style={{ fontSize: 12, color: C.text2 }}>
                {reportBooking?.customer?.fullName || 'Demo Patient'} · {reportBooking?.labName || `${BRAND.brand.name} Demo Diagnostics`} · Collected {new Date(reportBooking?.collectedAt || new Date().toISOString()).toLocaleDateString()}
              </Text>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', marginTop: 10 }}>Results</Text>
            <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ gap: 6 }}>
              {(reportBooking?.report?.tests || []).map((test, idx) => (
                <View key={idx} style={s.testRow}>
                  <Text style={{ flex: 1, fontSize: 13, color: C.text }}>{test.name}</Text>
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryDark }}>{test.result}</Text>
                    <Text style={{ fontSize: 11, color: C.text2 }}>{test.range ? `Range: ${test.range}` : ''}</Text>
                  </View>
                  <Badge text={test.flag || 'Normal'} tone="ok" />
                </View>
              ))}
            </ScrollView>
            <Text style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>{reportBooking?.report?.disclaimer || 'Demo report with synthetic results.'}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Btn variant="soft" title="Close" onPress={() => setReportBooking(null)} style={{ flex: 1, minHeight: 48 }} />
              <Btn title="Print / Save PDF" icon="printer" onPress={printReport} style={{ flex: 1, minHeight: 48 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.white },
  tabActive: { backgroundColor: C.primaryDark, borderColor: C.primaryDark },
  hdr: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  input: { backgroundColor: C.highlight, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, height: 46, fontSize: 14, color: C.text },
  modeBtn: { minWidth: 88, height: 40, borderRadius: 8, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white },
  modeBtnActive: { backgroundColor: C.teal50, borderColor: C.primary },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, backgroundColor: C.highlight, borderRadius: 10, paddingHorizontal: 10 },
});

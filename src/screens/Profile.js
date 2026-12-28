import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Btn, Card, confirmAction, Icon, notify, SectionTitle, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { DemoBanner } from '../components/DemoBanner';
import { useTranslation } from '../i18n';
import { inrPaise } from '../apiClient';
import { BRAND, C, shadow2 } from '../theme';
import { AddressForm } from '../components/AddressForm';
import { PasswordCard } from '../components/PasswordForm';
import { AskPharmacistModal } from '../components/AskPharmacistModal';

const initials = (name = '') => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'ME';

function Stat({ icon, value, label }) {
  return (
    <View style={s.stat}>
      <View style={s.statIc}><Icon name={icon} size={20} color={C.primaryDark} /></View>
      <Text style={{ fontSize: 18, fontWeight: '800', marginTop: 8 }}>{value}</Text>
      <Text style={{ fontSize: 12, color: C.text2, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

function Row({ icon, title, sub, onPress, right }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: C.highlight }]}>
      <View style={s.rowIc}><Icon name={icon} size={22} color={C.primaryDark} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '600' }}>{title}</Text>
        {sub ? <Text style={{ fontSize: 12, color: C.text2 }} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right}
      <Icon name="chevron-right" size={22} color={C.muted} />
    </Pressable>
  );
}

export function ProfileScreen({ navigation }) {
  const {
    user, orders, labBookings, activeLocationLabel,
    addresses, updateProfile, saveAddress, removeAddress, logout,
    demoMode,
  } = useApp();
  const { t, language, setLanguage } = useTranslation();
  const [pharmOpen, setPharmOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(String(user?.rawPhone || '').replace(/\D/g, '').slice(-10));
  const [savingProfile, setSavingProfile] = useState(false);

  const [addrForm, setAddrForm] = useState(null); // null | 'new' | the id of the address being edited

  if (!user) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 16, paddingTop: 48 }}>
        <Card style={{ alignItems: 'center', padding: 24, gap: 10 }}>
          <View style={s.avatar}><Icon name="account-outline" size={34} color={C.white} /></View>
          <Text style={{ fontSize: 20, fontWeight: '800' }}>{t('screenProfile')}</Text>
          <Text style={{ fontSize: 13, color: C.text2, textAlign: 'center' }}>{t('signInOrdersSub')}</Text>
          <Btn title={t('login')} icon="login" onPress={() => navigation.navigate('Login')} style={{ alignSelf: 'stretch', marginTop: 4, minHeight: 48 }} />
        </Card>
        <Card style={{ padding: 6 }}>
          <Row
            icon="translate"
            title={language === 'en' ? 'Language: English' : 'भाषा: हिन्दी'}
            sub="Tap to switch between English and हिन्दी"
            onPress={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            right={<Badge text={t('languageToggle')} tone="mint" />}
          />
          <Row
            icon="stethoscope"
            title={t('askPharmacist')}
            sub={t('pharmacistEmergency')}
            onPress={() => setPharmOpen(true)}
          />
          <Row
            icon="flask-outline"
            title={t('labsCardTitle')}
            sub={t('labsCardSub')}
            onPress={() => navigation.navigate('Main', { screen: 'Lab Tests' })}
          />
        </Card>
        <AskPharmacistModal visible={pharmOpen} onClose={() => setPharmOpen(false)} />
      </ScrollView>
    );
  }

  const savedPaise = orders.reduce((sum, order) => sum + Number(order.discountPaise || 0), 0);
  const goTab = (screen) => navigation.navigate('Main', { screen });

  const handleSaveProfile = async () => {
    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      notify('Full name required', 'Enter your full name (at least 2 characters).');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (!/^\d{10}$/.test(cleanPhone)) {
      notify('Phone number required', 'Enter a valid 10-digit phone number for order calls.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({ fullName: cleanName, email: email.trim() || null, phone: cleanPhone });
      setEditing(false);
    } catch (err) {
      notify('Update failed', err?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  // At least one address always stays. Without its default, the newest other address takes over (the server does the same).
  const confirmDeleteAddress = (addr) => {
    const nextDefault = addr.isDefault ? addresses.find((x) => x.id !== addr.id) : null;
    confirmAction(
      `Delete ${addr.label || 'this address'}?`,
      `${addr.addressLine}, ${addr.locality} - ${addr.pincode} will be removed.${nextDefault ? ` "${nextDefault.label}, ${nextDefault.locality}" becomes your default address.` : ''}`,
      'Delete',
      () => removeAddress(addr.id).catch((err) => notify('Address not deleted', err?.message || 'Please try again.')),
      'Keep',
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
      {demoMode ? <DemoBanner /> : null}
      <View style={s.hero}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={s.avatar}><Text style={{ color: C.white, fontSize: 26, fontWeight: '800' }}>{initials(user.name)}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 22, fontWeight: '800' }}>{user.name}</Text>
            {user.phone ? <View style={s.line}><Icon name="phone-outline" size={14} color={C.text2} /><Text style={{ fontSize: 13, color: C.text2 }}>{user.phone}</Text></View> : null}
            {user.email ? <View style={s.line}><Icon name="email-outline" size={14} color={C.text2} /><Text style={{ fontSize: 13, color: C.text2 }} numberOfLines={1}>{user.email}</Text></View> : null}
          </View>
          <Pressable onPress={() => {
            const currentName = user.fullName || user.full_name || user.name || '';
            const isPlaceholder = ['DawaDash Customer', 'DawaDash User', user.email].includes(currentName);
            setFullName(isPlaceholder ? '' : currentName);
            setEmail(user.email || '');
            setPhone(String(user.rawPhone || '').replace(/\D/g, '').slice(-10));
            setEditing((v) => !v);
          }}>
            <Icon name={editing ? 'close' : 'pencil-outline'} size={20} color={C.primaryDark} />
          </Pressable>
        </View>

        {editing && (
          <View style={{ gap: 8, marginTop: 14, backgroundColor: C.white, padding: 12, borderRadius: 14 }}>
            <TextInput value={fullName} onChangeText={setFullName} placeholder="Full name" style={s.inp} placeholderTextColor={C.muted} />
            <TextInput value={phone} onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit calling phone number" keyboardType="phone-pad" maxLength={10} style={s.inp} placeholderTextColor={C.muted} />
            <TextInput value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" style={s.inp} placeholderTextColor={C.muted} />
            <Btn small title={savingProfile ? 'Saving…' : 'Save profile'} disabled={savingProfile} onPress={handleSaveProfile} />
          </View>
        )}

        <Pressable accessibilityRole="button" onPress={() => goTab('Medicines')} style={s.area}>
          <Icon name="map-marker-outline" size={18} color={C.primaryDark} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.muted, letterSpacing: 0.6 }}>DISCOVERY AREA</Text>
            <Text style={{ fontSize: 14, fontWeight: '600' }}>{activeLocationLabel}</Text>
          </View>
          <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryDark }}>Change</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat icon="package-variant-closed" value={orders.length} label="Orders" />
        <Stat icon="flask-outline" value={labBookings.length} label="Lab bookings" />
        <Stat icon="piggy-bank-outline" value={inrPaise(savedPaise)} label="Discounts" />
      </View>

      <View>
        <SectionTitle icon="map-marker-multiple-outline" title={`Saved delivery addresses (${addresses.length})`}
          right={
            <Pressable accessibilityRole="button" onPress={() => setAddrForm((v) => (v === 'new' ? null : 'new'))}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryDark }}>{addrForm === 'new' ? 'Cancel' : '+ Add address'}</Text>
            </Pressable>
          }
        />
        <Card style={{ gap: 10 }}>
          {addrForm === 'new' && <AddressForm onDone={() => setAddrForm(null)} onCancel={() => setAddrForm(null)} />}
          {addresses.map((addr) => (addrForm === addr.id ? (
            <AddressForm key={addr.id} address={addr} onDone={() => setAddrForm(null)} onCancel={() => setAddrForm(null)} />
          ) : (
            <View key={addr.id} style={s.addrBox}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: '700' }}>{addr.label}</Text>
                {addr.isDefault ? <Badge text="Default" tone="ok" /> : null}
              </View>
              <Text style={{ fontSize: 12, color: C.text2, marginTop: 2 }}>
                {addr.addressLine}, {addr.locality}{addr.city ? `, ${addr.city}` : ''} - {addr.pincode}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${addr.label}`} onPress={() => setAddrForm(addr.id)} style={s.addrAction}>
                  <Icon name="pencil-outline" size={16} color={C.primaryDark} />
                  <Text style={s.addrActionText}>Edit</Text>
                </Pressable>
                {!addr.isDefault && (
                  <Pressable accessibilityRole="button" onPress={() => saveAddress({ isDefault: true }, addr.id)} style={s.addrAction}>
                    <Text style={s.addrActionText}>Make default</Text>
                  </Pressable>
                )}
                {addresses.length > 1 && (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${addr.label}`} onPress={() => confirmDeleteAddress(addr)} style={s.addrAction}>
                    <Icon name="delete-outline" size={16} color={C.errText} />
                    <Text style={[s.addrActionText, { color: C.errText }]}>Delete</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )))}
          {!addresses.length && !addrForm && (
            <Text style={{ fontSize: 12, color: C.muted }}>No delivery addresses saved yet.</Text>
          )}
        </Card>
      </View>

      <View>
        <SectionTitle icon="clipboard-list-outline" title="Orders & preferences" />
        <Card style={{ padding: 6 }}>
          <Row
            icon="translate"
            title={language === 'en' ? 'Language: English' : 'भाषा: हिन्दी'}
            sub="English / हिन्दी"
            onPress={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            right={<Badge text={t('languageToggle')} tone="mint" />}
          />
          <Row icon="clipboard-check-outline" title="My orders & status" sub={orders.length ? `${orders.length} order${orders.length > 1 ? 's' : ''} placed` : 'No orders yet'} onPress={() => goTab('Orders')} />
          <Row icon="history" title={t('myMedicines')} sub="Reorder past items to cart & set reminders" onPress={() => navigation.navigate('Refills')} />
          <Row icon="stethoscope" title={t('askPharmacist')} sub={t('askPharmacistSub')} onPress={() => setPharmOpen(true)} />
          <Row icon="line-scan" title={t('uploadPrescription')} sub="Camera photo or PDF" onPress={() => navigation.navigate('Scanner')} />
          <Row icon="flask-outline" title="Lab tests & reports" sub={`${labBookings.length} lab booking${labBookings.length === 1 ? '' : 's'}`} onPress={() => navigation.navigate('Main', { screen: 'Lab Tests' })} />
        </Card>
      </View>

      <PasswordCard />

      <Btn title={`Log out of ${BRAND.brand.name}`} icon="logout" variant="danger"
        onPress={() => confirmAction('Log out?', `Signed in as ${user.email || user.phone || user.name}.`, 'Log out', () => { logout(); navigation.popTo('Main'); })} />
      <AskPharmacistModal visible={pharmOpen} onClose={() => setPharmOpen(false)} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: C.teal50, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: C.mint, ...shadow2 },
  avatar: { width: 72, height: 72, borderRadius: 20, backgroundColor: C.primaryDark, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: C.white },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  area: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: 14, padding: 12, marginTop: 16 },
  stat: { flex: 1, backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.border, paddingVertical: 14, alignItems: 'center' },
  statIc: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14 },
  rowIc: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.highlight, alignItems: 'center', justifyContent: 'center' },
  inp: { backgroundColor: C.highlight, borderRadius: 10, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, height: 42, fontSize: 13 },
  addrBox: { paddingTop: 6, borderBottomWidth: 1, borderColor: C.well },
  addrAction: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40 },
  addrActionText: { fontSize: 12, fontWeight: '700', color: C.primaryDark },
});

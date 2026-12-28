import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Btn, confirmAction, Icon, notify, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { C } from '../theme';
import { addressPayload, addressProblem, fillFromPlace, namesAnotherPlace } from '../addressForm.mjs';

/** Adds a delivery address, or edits the given one. The place comes from the phone's GPS or from a search. */
export function AddressForm({ address = null, onDone, onCancel }) {
  const { addresses, activeLocation, saveAddress, locateHere, searchLocationPlaces } = useApp();
  const [form, setForm] = useState(() => ({
    label: address?.label || 'Home',
    addressLine: address?.addressLine || '',
    locality: address ? address.locality || '' : activeLocation?.area || '',
    city: address ? address.city || '' : activeLocation?.city || '',
    pincode: address?.pincode || '',
  }));
  const [picked, setPicked] = useState(null); // { lat, lng, exact, label }
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null); // null: nothing searched yet
  const [saving, setSaving] = useState(false);
  const pickSeq = useRef(0); // the last place the customer asked for wins
  const set = (part) => setForm((prev) => ({ ...prev, ...part }));

  useEffect(() => {
    const text = query.trim();
    if (text.length < 3) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      searchLocationPlaces(text)
        .then((list) => { if (active) setResults(list.slice(0, 5)); })
        .catch(() => { if (active) setResults([]); });
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [query, searchLocationPlaces]);

  const search = (text) => { setQuery(text); setResults(null); };

  const pick = (spot, exact) => {
    setPicked({ lat: spot.lat, lng: spot.lng, exact, label: spot.place.label });
    setForm((prev) => fillFromPlace(prev, spot, address));
    search('');
    setLocationError('');
  };

  const pickHere = async () => {
    const seq = ++pickSeq.current;
    setLocating(true);
    setLocationError('');
    try {
      const here = await locateHere();
      if (seq === pickSeq.current) pick(here, true);
    } catch (err) {
      if (seq === pickSeq.current) setLocationError(err?.message || 'Your location was not found. Search your area below.');
    } finally {
      setLocating(false);
    }
  };

  const pickResult = (place) => {
    pickSeq.current += 1;
    pick({ lat: place.lat, lng: place.lng, place }, false);
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveAddress(addressPayload(form, { picked, address, isFirst: addresses.length === 0 }), address?.id || null);
      onDone();
    } catch (err) {
      notify('Address not saved', err?.message || 'Could not save the address. Please try again.');
      setSaving(false);
    }
  };

  const submit = () => {
    const problem = addressProblem(form);
    if (problem) { notify('Incomplete address', problem); return; }
    if (address && !picked && namesAnotherPlace(form, address)) {
      confirmAction(
        'Is it still the same place?',
        'You changed the area, city or pin code but not the location. If you moved, go back and choose the new location so the rider finds you.',
        'Same place, save', save, 'Go back',
      );
      return;
    }
    void save();
  };

  const field = (key, label, placeholder, extra) => (
    <TextInput value={form[key]} onChangeText={(v) => set({ [key]: v })} accessibilityLabel={label} placeholder={placeholder}
      style={s.inp} placeholderTextColor={C.muted} {...extra} />
  );

  return (
    <View style={s.box}>
      <Text style={s.title}>{address ? `Edit ${address.label || 'address'}` : 'New address'}</Text>

      <Text style={s.label}>Location</Text>
      <Btn small variant="secondary" icon="crosshairs-gps" title={locating ? 'Finding your location…' : 'Use my current location'} disabled={locating || saving} onPress={pickHere} />
      <TextInput value={query} onChangeText={search} accessibilityLabel="Search location" placeholder="Or search area, landmark or pin code"
        style={s.inp} placeholderTextColor={C.muted} />
      {results?.map((place) => (
        <Pressable key={place.id} accessibilityRole="button" accessibilityLabel={`Choose ${place.label}`} onPress={() => pickResult(place)} style={s.result}>
          <Icon name="map-marker-outline" size={16} color={C.primaryDark} />
          <Text style={{ flex: 1, fontSize: 13 }}>{place.label}</Text>
        </Pressable>
      ))}
      {results && !results.length ? <Text style={s.hint}>No place found. Try a nearby area or the pin code.</Text> : null}
      {locationError ? <Text style={[s.hint, { color: C.errText }]}>{locationError}</Text> : null}
      {picked ? (
        <View style={s.picked}>
          <Icon name="map-marker-check" size={16} color={C.primaryDark} />
          <Text style={s.pickedText}>{picked.exact ? 'Your exact location: ' : 'Location: '}{picked.label}</Text>
        </View>
      ) : address ? <Text style={s.hint}>The saved location stays unless you choose a new one.</Text> : null}

      <Text style={s.label}>Address</Text>
      {field('label', 'Address label', 'Label (Home / Office)')}
      {field('addressLine', 'House and street', 'Flat / House No., Street / Landmark')}
      {field('locality', 'Area', 'Area / Locality')}
      {field('city', 'City', 'City')}
      {field('pincode', 'Pin code', '6-digit pin code', {
        keyboardType: 'number-pad', onChangeText: (v) => set({ pincode: v.replace(/\D/g, '').slice(0, 6) }),
      })}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn small variant="soft" title="Cancel" disabled={saving} onPress={onCancel} style={{ flex: 1 }} />
        <Btn small title={saving ? 'Saving…' : address ? 'Save changes' : 'Save address'} disabled={saving || locating} onPress={submit} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: { gap: 8, marginVertical: 6, padding: 12, borderRadius: 14, backgroundColor: C.highlight },
  title: { fontSize: 14, fontWeight: '800', color: C.text },
  label: { fontSize: 12, fontWeight: '700', color: C.text2, marginTop: 4 },
  inp: { backgroundColor: C.white, borderRadius: 10, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, height: 44, fontSize: 13 },
  hint: { fontSize: 12, color: C.text2 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: C.white },
  picked: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pickedText: { flex: 1, fontSize: 12, fontWeight: '700', color: C.primaryDark },
});

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { customerServices } from './services';
import { registerCustomerPushToken } from './services/notifications';
import { onPush, pushToken, startPush } from './push';
import { isOpenBooking } from './labBooking.mjs';
import {
  clearStoredSession,
  customerApi,
  loadStoredSession,
  normalizeUser,
  saveStoredSession,
} from './apiClient';
import { DEMO_USER } from './localData';
import { loadCart, saveCart } from './cartStorage.mjs';
import { mergeIntoCart } from './prescriptionReading.mjs';
import { clearStart, loadStart, saveStart } from './startCache.mjs';
import {
  formatAreaLabel,
  isAtAddress,
  reverseGeocodePlace,
  searchPlaces,
} from './locationService.mjs';
import {
  getSupabaseAccessToken,
  signInWithEmailPassword,
  signInWithGoogle as supabaseSignInWithGoogle,
  signOutSupabase,
  signUpWithEmailPassword,
  subscribeToOrderChannel,
  supabase,
} from './supabaseClient';

const Ctx = createContext(null);

// Exact delivery spots the customer pinned while standing there, by saved address. Kept on this device only.
const PINS_KEY = 'dawadash_address_pins_v1';
const loadPins = () => {
  try { return JSON.parse(globalThis.localStorage?.getItem(PINS_KEY) || '{}') || {}; } catch { return {}; }
};
const storePins = (pins) => {
  try { globalThis.localStorage?.setItem(PINS_KEY, JSON.stringify(pins)); } catch { /* private mode */ }
};

async function detectDeviceGps({ fresh = false } = {}) {
  if (Platform.OS === 'web' || typeof navigator !== 'undefined') {
    const geo = typeof navigator !== 'undefined' ? navigator.geolocation : null;
    if (!geo || typeof geo.getCurrentPosition !== 'function') {
      throw new Error('Location services are unavailable in this browser. Search your area or pin code below.');
    }
    return new Promise((resolve, reject) => {
      geo.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => {
          const msg = err?.code === 1
            ? 'Location permission was denied. Search your area or pin code below.'
            : 'Unable to determine GPS position right now. Search your area or pin code below.';
          reject(new Error(msg));
        },
        { enableHighAccuracy: true, timeout: fresh ? 15000 : 10000, maximumAge: fresh ? 0 : 60000 },
      );
    });
  }

  const Location = await import('expo-location');
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') {
    throw new Error('Location permission was denied. Search your area or pin code below.');
  }
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

export function AppProvider({ children, services = customerServices, api = customerApi, demoMode = false }) {
  const [user, setUserState] = useState(() => (demoMode ? normalizeUser(DEMO_USER) : normalizeUser(loadStoredSession().user)));
  const [authReady, setAuthReady] = useState(false);
  const [savedCart] = useState(() => (demoMode ? { cart: {}, retailerId: null, items: {} } : loadCart()));
  const [cart, setCart] = useState(savedCart.cart);
  const [cartRetailerId, setCartRetailerId] = useState(savedCart.retailerId);
  const [prescription, setPrescriptionState] = useState(null);
  // { id, status: 'sending' | 'failed' | 'reading' | 'done', result }: it is sent and read while the customer carries on.
  const [prescriptionReading, setPrescriptionReading] = useState(null);
  const rxJob = useRef(null); // the sending of the attached prescription: { promise, run }
  const setPrescription = useCallback((next) => {
    setPrescriptionState(next);
    if (next) return;
    setPrescriptionReading(null);
    rxJob.current = null; // an upload that is still running no longer counts
  }, []);
  const [addressPins, setAddressPins] = useState(loadPins);
  const [orders, setOrders] = useState([]);
  const [refillReminders, setRefillReminders] = useState([]);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' && navigator.onLine === false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.addEventListener) return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);
  const [labBookings, setLabBookings] = useState([]);
  const [labBookingsError, setLabBookingsError] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);

  // Live areas & dynamic location state (sources: 1. saved address -> 2. GPS -> 3. search place -> 4. /v2/areas)
  const [start] = useState(() => (demoMode ? null : loadStart()));
  const [areas, setAreas] = useState(start?.areas || []);
  const [areasLoading, setAreasLoading] = useState(!start);
  const [selectedArea, setSelectedArea] = useState(start?.area || null);
  const [pickedPlace, setPickedPlace] = useState(null);
  const [coords, setCoords] = useState(null);
  const [gpsPlaceLabel, setGpsPlaceLabel] = useState('');
  const [gpsLookupPending, setGpsLookupPending] = useState(false);
  const [locationStatus, setLocationStatus] = useState('idle'); // 'idle' | 'requesting' | 'gps' | 'denied'
  const [locationError, setLocationError] = useState(null);
  const [browseOverride, setBrowseOverride] = useState(null); // null | 'gps' | 'search' | 'area'

  const [retailers, setRetailers] = useState(start?.retailers || []);
  const [selectedRetailerId, setSelectedRetailerId] = useState(start?.retailerId || null);
  const [retailersLoading, setRetailersLoading] = useState(false);
  const [retailersError, setRetailersError] = useState(null);
  // The place and the store whose answer has arrived: until then a list is loading, never "empty".
  const [answeredPlace, setAnsweredPlace] = useState(null);
  const [answeredStore, setAnsweredStore] = useState(null);
  const nearbySeqRef = useRef(0);
  const wholeCatalogRef = useRef(null);

  const [medicines, setMedicines] = useState(start?.items || []);
  const [knownMedicines, setKnownMedicines] = useState(() => ({ ...savedCart.items, ...Object.fromEntries((start?.items || []).map((m) => [m.id, m])) }));
  useEffect(() => {
    if (!demoMode) saveCart({ cart, retailerId: cartRetailerId, known: knownMedicines });
  }, [demoMode, cart, cartRetailerId, knownMedicines]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState(null);
  const catalogRequestSeqRef = useRef(0);

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressIdState] = useState(null);
  const [paymentProviderConfigured, setPaymentProviderConfigured] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const setUser = useCallback((nextUser) => {
    setUserState(normalizeUser(nextUser));
  }, []);

  const setSelectedAddressId = useCallback((id) => {
    setSelectedAddressIdState(id);
    if (id) setBrowseOverride(null);
  }, []);

  useEffect(() => {
    api.health?.().then((h) => setPaymentProviderConfigured(Boolean(h?.paymentProviderConfigured))).catch(() => undefined);
  }, [api]);

  const refreshAreas = useCallback(async () => {
    if (!api.getAreas) {
      setAreasLoading(false);
      return [];
    }
    try {
      const res = await api.getAreas();
      const list = Array.isArray(res?.areas) ? res.areas : [];
      setAreas(list);
      setSelectedArea((prev) => {
        return (prev && list.find((a) => a.name === prev.name && a.city === prev.city)) || list[0] || null;
      });
      return list;
    } catch {
      return [];
    } finally {
      setAreasLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void refreshAreas();
  }, [refreshAreas]);

  const refreshCustomerData = useCallback(async () => {
    try {
      const [addrRes, ordRes, notifRes] = await Promise.all([
        api.listAddresses().catch(() => ({ addresses: [] })),
        api.listOrders().catch(() => ({ orders: [] })),
        api.listNotifications ? api.listNotifications().catch(() => ({ notifications: [] })) : Promise.resolve({ notifications: [] }),
      ]);
      const list = addrRes.addresses || [];
      setAddresses(list);
      setSelectedAddressIdState((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        return (list.find((a) => a.isDefault) || list[0] || null)?.id || null;
      });
      setOrders(ordRes.orders || []);
      setNotifications(notifRes.notifications || []);
    } catch {
      // Keep previous list if transient failure occurs.
    }
  }, [api]);

  const syncAuthenticatedSession = useCallback(async () => {
    if (demoMode) {
      saveStoredSession({ token: 'demo-token', expiresAt: null, user: DEMO_USER });
      setUserState(normalizeUser(DEMO_USER));
      await refreshCustomerData();
      return true;
    }
    const stored = loadStoredSession();
    const supaToken = await getSupabaseAccessToken();
    const token = supaToken || stored?.token;
    if (!token) return false;

    saveStoredSession({ token, expiresAt: stored?.expiresAt || null, user: stored?.user || null });
    try {
      const res = await api.me();
      const normalized = normalizeUser(res.user);
      setUserState(normalized);
      saveStoredSession({ token, expiresAt: stored?.expiresAt || null, user: res.user });
      if (typeof window !== 'undefined' && window.history?.replaceState && window.location) {
        if (window.location.search?.includes('auth=') || window.location.hash?.includes('access_token=')) {
          window.history.replaceState(null, '', window.location.pathname || '/');
        }
      }
      void registerCustomerPushToken();
      await refreshCustomerData();
      return true;
    } catch {
      clearStoredSession();
      setUserState(null);
      return false;
    }
  }, [api, refreshCustomerData, demoMode]);

  // Verify stored Supabase session on startup and subscribe to OAuth sign-in events
  useEffect(() => {
    let active = true;
    if (demoMode) {
      void syncAuthenticatedSession().finally(() => {
        if (active) setAuthReady(true);
      });
      return () => {
        active = false;
      };
    }
    (async () => {
      try {
        await syncAuthenticatedSession();
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') {
        void syncAuthenticatedSession();
      } else if (event === 'SIGNED_OUT') {
        clearStoredSession();
        setUserState(null);
      }
    });

    return () => {
      active = false;
      authSub?.subscription?.unsubscribe();
    };
  }, [syncAuthenticatedSession, demoMode]);

  // Fetch nearby verified active pharmacies whenever active coordinates change
  const refreshNearbyRetailers = useCallback(async (locationQuery) => {
    const seq = ++nearbySeqRef.current; // an answer for an earlier place must not replace this one
    if (!locationQuery || locationQuery.lat == null || locationQuery.lng == null) {
      setRetailers([]);
      setSelectedRetailerId(null);
      setRetailersLoading(false);
      return;
    }
    setRetailersLoading(true);
    setRetailersError(null);
    try {
      const res = await api.getNearbyRetailers(locationQuery);
      if (seq !== nearbySeqRef.current) return;
      const list = res.retailers || res.stores || [];
      setRetailers(list);
      setSelectedRetailerId((prev) => {
        if (prev && list.some((r) => r.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (err) {
      if (seq !== nearbySeqRef.current) return;
      setRetailersError(err?.message || 'Unable to load nearby verified pharmacies.');
      setRetailers([]);
      setSelectedRetailerId(null);
    } finally {
      if (seq === nearbySeqRef.current) {
        setRetailersLoading(false);
        setAnsweredPlace(locationQuery);
      }
    }
  }, [api]);

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) || null,
    [addresses, selectedAddressId],
  );

  // Ordered resolution: 1. selected saved address -> 2. device GPS -> 3. search place -> 4. /v2/areas chip
  const activeLocation = useMemo(() => {
    const addrReady = selectedAddress?.latitude != null && selectedAddress?.longitude != null;
    if (browseOverride === null && addrReady) {
      return {
        source: 'address',
        lat: Number(selectedAddress.latitude),
        lng: Number(selectedAddress.longitude),
        label: [selectedAddress.locality, selectedAddress.city].filter(Boolean).join(', ') || selectedAddress.label || 'Saved address',
        area: selectedAddress.locality || '',
        city: selectedAddress.city || '',
      };
    }
    if ((browseOverride === 'gps' || browseOverride === null) && coords?.lat != null && coords?.lng != null) {
      return {
        source: 'gps',
        lat: coords.lat,
        lng: coords.lng,
        label: gpsLookupPending ? 'Finding your area…' : (gpsPlaceLabel || 'Your current location'),
        area: '',
        city: '',
      };
    }
    if ((browseOverride === 'search' || browseOverride === null) && pickedPlace?.lat != null && pickedPlace?.lng != null) {
      return {
        source: 'search',
        lat: pickedPlace.lat,
        lng: pickedPlace.lng,
        label: pickedPlace.label,
        area: pickedPlace.area || '',
        city: pickedPlace.city || '',
      };
    }
    if (selectedArea?.lat != null && selectedArea?.lng != null) {
      return {
        source: 'area',
        lat: selectedArea.lat,
        lng: selectedArea.lng,
        label: formatAreaLabel(selectedArea),
        area: selectedArea.name || '',
        city: selectedArea.city || '',
      };
    }
    if (addrReady) {
      return {
        source: 'address',
        lat: Number(selectedAddress.latitude),
        lng: Number(selectedAddress.longitude),
        label: [selectedAddress.locality, selectedAddress.city].filter(Boolean).join(', ') || selectedAddress.label || 'Saved address',
        area: selectedAddress.locality || '',
        city: selectedAddress.city || '',
      };
    }
    return {
      source: 'none',
      lat: null,
      lng: null,
      label: gpsLookupPending ? 'Finding your area…' : 'Choose your area',
      area: '',
      city: '',
    };
  }, [browseOverride, selectedAddress, coords, gpsLookupPending, gpsPlaceLabel, pickedPlace, selectedArea]);

  const effectiveLocationQuery = useMemo(
    () => (activeLocation.lat != null && activeLocation.lng != null
      ? { lat: activeLocation.lat, lng: activeLocation.lng }
      : null),
    [activeLocation.lat, activeLocation.lng],
  );

  useEffect(() => {
    void refreshNearbyRetailers(effectiveLocationQuery);
  }, [effectiveLocationQuery, refreshNearbyRetailers]);

  // Fetch store-scoped medicine catalogue when active store or search query changes
  // quiet: pick up new stock in the background, keeping the list on screen (no spinner, no error).
  const refreshCatalog = useCallback(async (query = '', { quiet = false } = {}) => {
    if (!selectedRetailerId) {
      setMedicines([]);
      return;
    }
    const seq = quiet ? catalogRequestSeqRef.current : ++catalogRequestSeqRef.current;
    const cleanQuery = String(query || '').trim();
    if (!quiet) {
      setCatalogLoading(true);
      setCatalogError(null);
    }
    try {
      const items = await api.getCatalogMedicines({
        retailerId: selectedRetailerId,
        ...(cleanQuery ? { q: cleanQuery } : {}),
      });
      if (seq !== catalogRequestSeqRef.current) return;
      setCatalogError(null);
      setMedicines(items);
      if (!cleanQuery) wholeCatalogRef.current = { retailerId: selectedRetailerId, items };
      setKnownMedicines((prev) => {
        const next = { ...prev };
        for (const item of items) {
          next[item.id] = item;
          for (const eq of item.equivalents || []) {
            if (!next[eq.id]) next[eq.id] = eq;
          }
        }
        return next;
      });
    } catch (err) {
      if (quiet || seq !== catalogRequestSeqRef.current) return;
      setCatalogError(err?.message || 'Unable to load store inventory.');
      setMedicines([]);
    } finally {
      if (!quiet && seq === catalogRequestSeqRef.current) {
        setCatalogLoading(false);
        setAnsweredStore(selectedRetailerId);
      }
    }
  }, [api, selectedRetailerId]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const storesPending = retailersLoading || (effectiveLocationQuery ? answeredPlace !== effectiveLocationQuery : areasLoading);
  const productsPending = catalogLoading || storesPending || Boolean(selectedRetailerId && answeredStore !== selectedRetailerId);

  // Saved for the next visit only while shopping by area; with an address or GPS the next start waits for that place.
  useEffect(() => {
    if (demoMode || storesPending || productsPending) return;
    const whole = wholeCatalogRef.current;
    if (activeLocation.source !== 'area') clearStart();
    else if (whole?.retailerId === selectedRetailerId && whole?.items.length) {
      saveStart({ area: selectedArea, areas, retailers, retailerId: selectedRetailerId, items: whole.items });
    }
  }, [demoMode, storesPending, productsPending, activeLocation.source, selectedArea, areas, retailers, selectedRetailerId]);

  const selectLiveArea = useCallback((area) => {
    setLocationError(null);
    setSelectedArea(area);
    setBrowseOverride('area');
  }, []);

  const selectSearchPlace = useCallback((place) => {
    setLocationError(null);
    setPickedPlace(place);
    setBrowseOverride('search');
  }, []);

  const searchLocationPlaces = useCallback(async (query) => searchPlaces(query), []);

  const requestGpsLocation = useCallback(async () => {
    setLocationStatus('requesting');
    setLocationError(null);
    setGpsLookupPending(true);
    setGpsPlaceLabel('Finding your area…');
    try {
      const gps = await detectDeviceGps();
      setCoords(gps);
      setLocationStatus('gps');
      setBrowseOverride('gps');
      const resolved = await reverseGeocodePlace(gps, { areas });
      setGpsPlaceLabel(resolved.label);
      return { ...gps, place: resolved };
    } catch (err) {
      setLocationStatus('denied');
      setLocationError(err?.message || 'Unable to read device GPS.');
      return null;
    } finally {
      setGpsLookupPending(false);
    }
  }, [areas]);

  /** This phone's exact position now and the name of the place; leaves the shopping location alone. */
  /** Only the point, at once: locateHere also looks up the name of the place. */
  const locateSpot = useCallback(() => detectDeviceGps({ fresh: true }), []);

  const locateHere = useCallback(async () => {
    const gps = await detectDeviceGps({ fresh: true });
    return { ...gps, place: await reverseGeocodePlace(gps, { areas }) };
  }, [areas]);

  const selectRetailer = useCallback((retailerId, { resetCart = false } = {}) => {
    if (resetCart) {
      setCart({});
      setCartRetailerId(retailerId);
    }
    setSelectedRetailerId(retailerId);
  }, []);

  const setQty = useCallback((id, q, overrideRetailerId = null) => {
    const targetStore = overrideRetailerId || selectedRetailerId;
    setCart((prev) => {
      const n = { ...prev };
      if (q <= 0) delete n[id];
      else n[id] = q;
      if (Object.keys(n).length === 0) setCartRetailerId(null);
      else if (targetStore) setCartRetailerId(targetStore);
      return n;
    });
  }, [selectedRetailerId]);

  const clearCart = useCallback(() => {
    setCart({});
    setCartRetailerId(null);
  }, []);

  const lines = useMemo(() => {
    const byId = new Map(medicines.map((m) => [m.id, m]));
    return Object.entries(cart)
      .map(([id, qty]) => {
        const med = byId.get(id) || knownMedicines[id];
        return med ? { ...med, qty } : null;
      })
      .filter(Boolean);
  }, [cart, medicines, knownMedicines]);

  const count = useMemo(() => lines.reduce((s, l) => s + l.qty, 0), [lines]);
  const mrpTotalPaise = useMemo(() => lines.reduce((s, l) => s + (l.mrpPaise || 0) * l.qty, 0), [lines]);
  const subtotalPaise = useMemo(() => lines.reduce((s, l) => s + (l.finalUnitPricePaise || 0) * l.qty, 0), [lines]);
  const mrpTotal = Math.round(mrpTotalPaise / 100 * 100) / 100;
  const subtotal = Math.round(subtotalPaise / 100 * 100) / 100;

  const selectedRetailer = useMemo(
    () => retailers.find((r) => r.id === (cartRetailerId || selectedRetailerId)) || retailers[0] || null,
    [retailers, cartRetailerId, selectedRetailerId],
  );

  // Supabase Auth: Email + Password or Google ONLY (no mobile number)
  const signInWithEmail = useCallback(async ({ email, password }) => {
    const authData = await signInWithEmailPassword(email, password);
    const token = authData?.session?.access_token || await getSupabaseAccessToken();
    if (token) {
      saveStoredSession({ token, expiresAt: authData?.session?.expires_at || null, user: null });
    }
    const me = await api.me();
    saveStoredSession({ token, expiresAt: authData?.session?.expires_at || null, user: me.user });
    setUserState(normalizeUser(me.user));
    void registerCustomerPushToken();
    await refreshCustomerData();
    return me.user;
  }, [api, refreshCustomerData]);

  const signUpWithEmail = useCallback(async ({ email, password, fullName, phone }) => {
    const authData = await signUpWithEmailPassword(email, password, fullName);
    const token = authData?.session?.access_token;
    if (!token) {
      return { needsConfirmation: true };
    }
    saveStoredSession({ token, expiresAt: authData?.session?.expires_at || null, user: null });
    const updatePayload = {};
    if (fullName && String(fullName).trim().length >= 2) updatePayload.fullName = String(fullName).trim();
    if (email) updatePayload.email = email;
    if (phone) updatePayload.phone = phone;
    if (Object.keys(updatePayload).length > 0) {
      await api.updateMe(updatePayload).catch(() => {});
    }
    const me = await api.me();
    saveStoredSession({ token, expiresAt: authData?.session?.expires_at || null, user: me.user });
    setUserState(normalizeUser(me.user));
    void registerCustomerPushToken();
    await refreshCustomerData();
    return { user: me.user, needsConfirmation: false };
  }, [api, refreshCustomerData]);

  const signInWithGoogle = useCallback(async () => {
    const data = await supabaseSignInWithGoogle();
    if (Platform.OS !== 'web' && data?.url) {
      await Linking.openURL(data.url);
    }
    return data;
  }, []);

  const updateProfile = useCallback(async ({ fullName, email, phone }) => {
    const payload = {};
    if (fullName !== undefined) payload.fullName = fullName;
    if (email !== undefined) payload.email = email;
    if (phone !== undefined) payload.phone = phone;
    const res = await api.updateMe(payload);
    const normalized = normalizeUser(res.user);
    setUserState(normalized);
    const stored = loadStoredSession();
    if (stored?.token) saveStoredSession({ ...stored, user: res.user });
    return normalized;
  }, [api]);

  const logout = useCallback(async () => {
    const fcmToken = pushToken();
    if (fcmToken && api?.unregisterDeviceToken) {
      await api.unregisterDeviceToken({ fcmToken }).catch(() => undefined);
    }
    await signOutSupabase();
    clearStoredSession();
    setUserState(null);
    setAddresses([]);
    setSelectedAddressIdState(null);
    setOrders([]);
    setLabBookings([]);
    setLabBookingsError(null);
    setPrescription(null);
    clearCart(); // it is kept on this device: not for the next person who signs in
    setAddressPins({});
    storePins({});
  }, [api, clearCart, setPrescription]);

  const setAddressPin = useCallback((addressId, pin) => {
    setAddressPins((prev) => {
      const next = { ...prev };
      if (pin) next[addressId] = { lat: pin.lat, lng: pin.lng };
      else delete next[addressId];
      storePins(next);
      return next;
    });
  }, []);

  /** The customer is at this address now: remember the exact spot for the rider. Browsing stays where it was. */
  const pinAddressHere = useCallback(async (addressId) => {
    const pin = await detectDeviceGps({ fresh: true });
    setAddressPin(addressId, pin);
    return pin;
  }, [setAddressPin]);

  /** Checks where the phone is now. At the address: saves and returns the spot. Somewhere else, or not found: null. */
  const pinIfAtAddress = useCallback(async (addressId) => {
    const at = await detectDeviceGps({ fresh: true }).catch(() => null);
    if (!at || !isAtAddress(addresses.find((x) => x.id === addressId), at)) return null;
    setAddressPin(addressId, at);
    return at;
  }, [addresses, setAddressPin]);

  // Addresses CRUD (sends map point: pin -> GPS -> area's point)
  const saveAddress = useCallback(async ({ pin, ...payload }, existingId = null) => {
    const areaLat = pickedPlace?.lat ?? selectedArea?.lat ?? areas[0]?.lat ?? null;
    const areaLng = pickedPlace?.lng ?? selectedArea?.lng ?? areas[0]?.lng ?? null;
    const res = existingId
      ? await api.updateAddress(existingId, payload)
      : await api.createAddress({
        ...payload,
        latitude: payload.latitude ?? coords?.lat ?? areaLat,
        longitude: payload.longitude ?? coords?.lng ?? areaLng,
      });
    await refreshCustomerData();
    const createdId = res?.id || res?.address?.id;
    if (createdId && pin !== undefined) setAddressPin(createdId, pin); // null forgets the old spot
    if (createdId && (!existingId || payload.isDefault)) { // a plain edit does not switch the delivery address
      setSelectedAddressIdState(createdId);
      setBrowseOverride(null);
    }
    return res;
  }, [api, coords, pickedPlace, selectedArea, areas, refreshCustomerData, setAddressPin]);

  const removeAddress = useCallback(async (id) => {
    await api.deleteAddress(id);
    setAddressPin(id, null);
    await refreshCustomerData();
  }, [api, refreshCustomerData, setAddressPin]);

  // Prescriptions & Orders
  const uploadPrescriptionFile = useCallback((input, orderId) => api.uploadPrescription({
    source: input.source,
    mimeType: input.mimeType || (input.source === 'pdf' ? 'application/pdf' : 'image/jpeg'),
    fileName: input.file?.name || input.fileName || undefined,
    ...(orderId ? { orderId } : {}),
    sizeBytes: input.file?.size,
    file: input.file,
  }), [api]);

  // A picked photo is only a temporary address that is cleared after use, so keep the file itself.
  const withFile = useCallback(async (input) => (
    input.file ? input : { ...input, file: await (await fetch(input.uri)).blob() }
  ), []);


  const replaceOrderPrescription = useCallback(
    async (orderId, input) => uploadPrescriptionFile(await withFile(input), orderId),
    [uploadPrescriptionFile, withFile],
  );

  /** Finds the medicines on an uploaded prescription in this pharmacy's stock. */
  const readPrescription = useCallback(async (prescriptionId) => {
    const store = selectedRetailer;
    if (!store) return { reason: 'no_store', items: [], store: null };
    if (!api.readPrescription) return { reason: 'reader_unavailable', items: [], store };
    let reading;
    try {
      reading = await api.readPrescription(prescriptionId, store);
    } catch {
      return { reason: 'reader_unavailable', items: [], store };
    }
    const matched = reading.items.filter((it) => it.status === 'matched');
    const offered = [...matched.map((it) => it.item), ...reading.items.flatMap((it) => it.options.map((o) => o.item))];
    setKnownMedicines((prev) => ({ ...prev, ...Object.fromEntries(offered.map((m) => [m.id, m])) }));
    return { ...reading, store };
  }, [api, selectedRetailer]);

  /**
   * Attaches the prescription at once; making it small, sending it and reading it go on in the background.
   * prepare() returns { file, mimeType }. Placing the order waits for the sending (rxJob).
   */
  const attachPrescription = useCallback(({ source, prepare }) => {
    const online = Boolean(loadStoredSession().token);
    const localId = `local-${Date.now()}`;
    const job = {};
    const isCurrent = () => rxJob.current === job;
    const send = async () => {
      job.input = job.input || { source, ...(await prepare()) };
      return online ? uploadPrescriptionFile(job.input) : (services.uploadPrescription || services.attachPrescription)(job.input);
    };
    job.run = () => {
      setPrescription({ source, state: 'sending' });
      setPrescriptionReading({ id: localId, status: 'sending', result: null });
      job.promise = send();
      job.promise.then((saved) => {
        if (!isCurrent()) return;
        setPrescription(online ? { ...job.input, id: saved.id, status: saved.status } : { ...job.input, ...saved, draftOnly: true });
        setPrescriptionReading({ id: saved.id, status: 'reading', result: null });
        void readPrescription(saved.id).then((result) => {
          // Removed, replaced or already ordered meanwhile: this answer is no longer wanted.
          setPrescriptionReading((now) => (now?.id === saved.id ? { ...now, status: 'done', result } : now));
        });
      }, () => {
        if (!isCurrent()) return;
        setPrescription({ source, state: 'failed' });
        setPrescriptionReading({ id: localId, status: 'failed', result: null });
      });
      return job.promise;
    };
    rxJob.current = job;
    void job.run().catch(() => undefined); // shown as 'failed' above
  }, [services, uploadPrescriptionFile, readPrescription, setPrescription]);

  const retryPrescription = useCallback(() => { void rxJob.current?.run().catch(() => undefined); }, []);

  /** The customer opened the result: only now do the matched medicines go into the cart, once. */
  const acceptPrescriptionReading = useCallback(() => {
    const { result, accepted } = prescriptionReading || {};
    if (!result || accepted) return;
    const matched = result.items.filter((it) => it.status === 'matched');
    if (matched.length) {
      setCart((prev) => mergeIntoCart(prev, matched));
      setCartRetailerId(result.store.id);
    }
    setPrescriptionReading((now) => (now ? { ...now, accepted: true } : now));
  }, [prescriptionReading]);

  const fetchQuote = useCallback(async ({ fulfillmentMode, addressId, deliveryAddress, items }) => {
    const retailerId = cartRetailerId || selectedRetailerId;
    if (!retailerId || !items?.length) return null;
    if (!loadStoredSession().token && !demoMode) return null;
    return api.quoteOrder({ retailerId, fulfillmentMode, addressId, deliveryAddress, items });
  }, [api, cartRetailerId, selectedRetailerId, demoMode]);

  const placeOrder = useCallback(async ({
    retailerId: explicitRetailerId,
    fulfillmentMode,
    paymentMode = 'cash_on_delivery',
    addressId,
    deliveryAddress,
    prescriptionId,
    items,
    idempotencyKey,
    pin,
  }) => {
    const retailerId = explicitRetailerId || cartRetailerId || selectedRetailerId;
    if (!retailerId) throw new Error('Select a nearby verified pharmacy before placing an order.');

    let resolvedRxId = prescriptionId || prescription?.id || null;
    if (prescription?.state && rxJob.current) { // still on its way, or it failed: the order needs it first
      const saved = await (prescription.state === 'failed' ? rxJob.current.run() : rxJob.current.promise).catch(() => {
        throw new Error('Your prescription could not be sent. Check your internet and try again.');
      });
      resolvedRxId = saved.id;
    }
    // Already uploaded prescriptions keep their id; only one picked before signing in still has to be sent.
    if (prescription && !prescription.state && (!resolvedRxId || prescription.draftOnly)) {
      const savedRx = await uploadPrescriptionFile(prescription);
      resolvedRxId = savedRx.id;
    }

    const key = idempotencyKey || `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const res = await api.createOrder(
      {
        retailerId,
        fulfillmentMode,
        paymentMode,
        addressId,
        deliveryAddress,
        prescriptionId: resolvedRxId,
        items,
        ...(pin ? { deliveryLat: pin.lat, deliveryLng: pin.lng, locationPinned: true } : {}),
      },
      key,
    );
    clearCart();
    setPrescription(null);
    const ordList = await api.listOrders().catch(() => ({ orders: [res.order] }));
    setOrders(ordList.orders || [res.order]);
    return res.order;
  }, [api, cartRetailerId, selectedRetailerId, prescription, setPrescription, clearCart, uploadPrescriptionFile]);

  const initiateRazorpayOrder = useCallback((orderId) => api.createRazorpayOrder(orderId), [api]);

  const verifyRazorpayPayment = useCallback(async (payload) => {
    const res = await api.verifyRazorpayPayment(payload);
    await refreshCustomerData();
    return res.order;
  }, [api, refreshCustomerData]);

  const retryOrderPayment = useCallback(async (orderId) => {
    const res = await api.retryPayment(orderId);
    await refreshCustomerData();
    return res.order;
  }, [api, refreshCustomerData]);

  const cancelCustomerOrder = useCallback(async (orderId, reason) => {
    const res = await api.cancelOrder(orderId, reason);
    await refreshCustomerData();
    return res.order;
  }, [api, refreshCustomerData]);

  /** null when this data source has no single-order call (demo mode): the list entry is shown instead. */
  const fetchOrder = useCallback(async (orderId) => (api.getOrder ? (await api.getOrder(orderId)).order : null), [api]);
  const changeOrder = useCallback((orderId, payload) => api.changeOrder(orderId, payload), [api]);

  const fetchOrderTracking = useCallback((orderId) => api.getOrderTracking(orderId), [api]);

  const markNotificationRead = useCallback(async (notifId) => {
    // Shown as read at once, and as unread again if that could not be saved.
    const mark = (readAt) => setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, readAt } : n)));
    mark(new Date().toISOString());
    await api.markNotificationRead(notifId).catch(() => mark(null));
  }, [api]);

  const submitOrderReview = useCallback(async (orderId, payload) => {
    const res = await api.submitOrderReview(orderId, payload);
    if (res?.order) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    }
    return res;
  }, [api]);

  const submitOrderComplaint = useCallback(async (orderId, payload) => {
    const res = await api.submitOrderComplaint(orderId, payload);
    if (res?.order) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    }
    return res;
  }, [api]);

  const listOrders = useCallback(async () => {
    if (!loadStoredSession().token) return [];
    const [res, notifRes] = await Promise.all([
      api.listOrders(),
      api.listNotifications ? api.listNotifications().catch(() => ({ notifications: [] })) : Promise.resolve({ notifications: [] }),
    ]);
    setNotifications(notifRes.notifications || []);
    return res.orders || [];
  }, [api]);

  const loadLabBookings = useCallback(async () => {
    try {
      const res = await api.listLabBookings();
      setLabBookings(res.bookings || []);
      setLabBookingsError(null);
    } catch (err) {
      setLabBookingsError(err?.message || 'Your lab bookings did not load.'); // the last list stays on screen
    }
  }, [api]);

  const saveLabBooking = useCallback((booking) => {
    setLabBookings((prev) => (prev.some((b) => b.id === booking.id) ? prev.map((b) => (b.id === booking.id ? booking : b)) : [booking, ...prev]));
    return booking;
  }, []);

  const placeLabBooking = useCallback(async (payload) => saveLabBooking((await api.createLabBooking(payload)).booking), [api, saveLabBooking]);

  const changeLabBooking = useCallback(async (id, action, payload) => {
    try {
      return saveLabBooking((await api.changeLabBooking(id, action, payload)).booking);
    } catch (err) {
      void loadLabBookings(); // it may have moved on meanwhile, e.g. the technician left
      throw err;
    }
  }, [api, saveLabBooking, loadLabBookings]);

  const openLabReport = useCallback(async (id) => {
    const { url } = await api.getLabReport(id);
    await Linking.openURL(url);
  }, [api]);

  const loadSubscriptions = useCallback(async () => {
    if (!api?.listSubscriptions) return [];
    const res = await api.listSubscriptions().catch(() => ({ subscriptions: [] }));
    const list = res.subscriptions || [];
    setSubscriptions(list);
    return list;
  }, [api]);

  const startSubscription = useCallback(async (payload) => {
    if (!api?.createSubscription) throw new Error('Subscriptions are not available.');
    const res = await api.createSubscription(payload);
    if (res?.subscription) setSubscriptions((prev) => [res.subscription, ...prev]);
    return res?.subscription || null;
  }, [api]);

  const updateSubscription = useCallback(async (id, patch) => {
    if (!api?.updateSubscription) throw new Error('Subscriptions are not available.');
    const res = await api.updateSubscription(id, patch);
    if (res?.subscription) {
      setSubscriptions((prev) => prev.map((item) => (item.id === id ? res.subscription : item)));
    }
    return res?.subscription || null;
  }, [api]);

  const cancelSubscription = useCallback(async (id) => {
    if (!api?.cancelSubscription) throw new Error('Subscriptions are not available.');
    const res = await api.cancelSubscription(id);
    if (res?.subscription) {
      setSubscriptions((prev) => prev.map((item) => (item.id === id ? res.subscription : item)));
    }
    return res?.subscription || null;
  }, [api]);

  const subscribeOrderStatus = useCallback((orderId, onStatusChange, onRiderLocation) => {
    const unsubRealtime = subscribeToOrderChannel(orderId, {
      onOrderEvent: (payload) => {
        if (payload?.status || payload?.toStatus) {
          const nextStatus = payload.status || payload.toStatus;
          setOrders((prev) =>
            prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus, updatedAt: new Date().toISOString() } : o)),
          );
        }
        void refreshCustomerData();
        if (typeof onStatusChange === 'function') onStatusChange(payload);
      },
      onRiderLocation,
    });
    return unsubRealtime;
  }, [refreshCustomerData]);

  // Android shell push registration (window.DawaDashNative): register token on sign-in and token refresh.
  const userId = user?.id || null;
  useEffect(() => {
    if (!userId || !api?.registerDeviceToken) return undefined;
    const stopToken = startPush((fcmToken) =>
      api.registerDeviceToken({ fcmToken, platform: 'android', appKind: 'customer' }),
    );
    const stopPush = onPush(() => { void refreshCustomerData(); });
    return () => {
      stopToken();
      stopPush();
    };
  }, [userId, api, refreshCustomerData]);

  // Lab bookings: loaded at sign-in and on each notification, then every minute while one is still open.
  // Not before authReady: until then the saved sign-in may be an expired one, which the API refuses.
  const labBookingOpen = labBookings.some(isOpenBooking);
  useEffect(() => {
    if (!userId || !authReady) return undefined;
    void loadLabBookings();
    return onPush(() => { void loadLabBookings(); });
  }, [userId, authReady, loadLabBookings]);
  useEffect(() => {
    if (!userId || !labBookingOpen) return undefined;
    const refresh = () => { if (globalThis.document?.visibilityState !== 'hidden') void loadLabBookings(); };
    const timer = setInterval(refresh, 60_000);
    globalThis.document?.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      globalThis.document?.removeEventListener('visibilitychange', refresh);
    };
  }, [userId, labBookingOpen, loadLabBookings]);

  // The chat of one order. peek: only whether it is open and how many messages are new.
  const fetchOrderChat = useCallback((orderId, options) => api.getOrderChat(orderId, options), [api]);
  const sendOrderMessage = useCallback((orderId, text) => api.sendOrderMessage(orderId, text), [api]);
  /** Before there is an order: the chat with the pharmacy of the cart. */
  const fetchStoreChat = useCallback((storeId, options) => api.getStoreChat(storeId, options), [api]);
  const sendStoreMessage = useCallback((storeId, text) => api.sendStoreMessage(storeId, text), [api]);
  const answerDelivery = useCallback(async (orderId, payload) => (await api.answerDelivery(orderId, payload)).order, [api]);

  const loadRefillReminders = useCallback(async () => {
    if (!api?.listRefillReminders) return [];
    const res = await api.listRefillReminders().catch(() => ({ reminders: [] }));
    const list = res.reminders || [];
    setRefillReminders(list);
    return list;
  }, [api]);

  const saveRefillReminder = useCallback(async (payload) => {
    const res = await api.saveRefillReminder(payload);
    if (res?.reminder) {
      setRefillReminders((prev) => {
        const rest = prev.filter((r) => r.itemId !== res.reminder.itemId);
        return [res.reminder, ...rest];
      });
    }
    return res?.reminder || null;
  }, [api]);

  const removeRefillReminder = useCallback(async (reminderId) => {
    const removed = refillReminders.find((r) => r.id === reminderId);
    setRefillReminders((prev) => prev.filter((r) => r.id !== reminderId));
    try {
      await api.deleteRefillReminder(reminderId);
    } catch (err) {
      if (removed) setRefillReminders((prev) => [...prev.filter((r) => r.id !== reminderId), removed]);
      throw err;
    }
  }, [api, refillReminders]);

  const respondToSubstitution = useCallback(async (orderId, proposalId, decision) => {
    const res = await api.respondSubstitution(orderId, proposalId, decision);
    await refreshCustomerData();
    return res;
  }, [api, refreshCustomerData]);

  const value = {
    authReady,
    isOffline,
    user,
    setUser,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    updateProfile,
    logout,
    cart,
    cartRetailerId,
    setQty,
    clearCart,
    prescription,
    setPrescription,
    orders,
    setOrders,
    fetchOrderChat,
    sendOrderMessage,
    fetchStoreChat,
    sendStoreMessage,
    answerDelivery,
    refillReminders,
    loadRefillReminders,
    saveRefillReminder,
    removeRefillReminder,
    subscriptions,
    loadSubscriptions,
    startSubscription,
    updateSubscription,
    cancelSubscription,
    respondToSubstitution,
    labBookings,
    labBookingsError,
    loadLabBookings,
    changeLabBooking,
    openLabReport,
    demoMode,
    areas,
    areasLoading,
    refreshAreas,
    selectedArea,
    selectLiveArea,
    pickedPlace,
    selectSearchPlace,
    searchLocationPlaces,
    activeLocation,
    activeLocationLabel: activeLocation.label,
    coords,
    gpsPlaceLabel,
    gpsLookupPending,
    locationStatus,
    locationError,
    requestGpsLocation,
    retailers,
    selectedRetailer,
    selectRetailer,
    retailersLoading: storesPending,
    retailersError,
    refreshNearbyRetailers,
    medicines,
    catalogLoading: productsPending,
    catalogError,
    refreshCatalog,
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    saveAddress,
    removeAddress,
    lines,
    count,
    mrpTotal,
    subtotal,
    mrpTotalPaise,
    subtotalPaise,
    fetchQuote,
    placeOrder,
    initiateRazorpayOrder,
    verifyRazorpayPayment,
    retryOrderPayment,
    cancelCustomerOrder,
    fetchOrder,
    changeOrder,
    fetchOrderTracking,
    markNotificationRead,
    submitOrderReview,
    submitOrderComplaint,
    paymentProviderConfigured,
    notifications,
    listOrders,
    attachPrescription,
    replaceOrderPrescription,
    prescriptionReading,
    retryPrescription,
    acceptPrescriptionReading,
    addressPins,
    pinAddressHere,
    pinIfAtAddress,
    setAddressPin,
    placeLabBooking,
    locateHere,
    locateSpot,
    subscribeOrderStatus,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useApp = () => useContext(Ctx);

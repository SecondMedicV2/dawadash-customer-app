import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRAND, C, shadow2 } from '../theme';
import { Badge, Card, confirmAction, Icon, Stepper, T, Text, TextInput } from '../ui';
import { useApp } from '../store';
import { useTranslation } from '../i18n';
import { FILTERS } from '../data';
import { inrPaise } from '../apiClient';
import { formatAreaLabel } from '../locationService.mjs';
import { ANDROID_APP_DOWNLOAD_PATH, isWebOutsideAndroidApp } from '../appShell';
import { AskPharmacistModal } from '../components/AskPharmacistModal';
import { DemoBanner } from '../components/DemoBanner';
import { OfflineBanner, SkeletonCard } from '../components/NetworkAndSkeleton';
import { ProductThumb } from '../components/ProductThumb';
import { CareHomeIntro } from '../components/CareHomeIntro';
import { daysUntil, formatBatchExpiry, fuzzyMatchMedicine } from '../utils/trustHelpers.mjs';
import { notify } from '../ui';

const RECENT_SEARCH_KEY = 'dd_recent_searches_v1';
function loadRecentSearches() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      const parsed = JSON.parse(globalThis.localStorage.getItem(RECENT_SEARCH_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
    }
  } catch {}
  return [];
}
function saveRecentSearches(items) {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      globalThis.localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(items.slice(0, 6)));
    }
  } catch {}
}

const initials = (name = '') => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'ME';

/** App header: brand + 24x7 pill, active place name (never coordinates), language switch, account button. */
export function Header() {
  const { user, activeLocation, activeLocationLabel, demoMode } = useApp();
  const { t, language, setLanguage } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const isGps = activeLocation?.source === 'gps';

  return (
    <>
    <View style={[h.row, { paddingTop: Math.max(insets.top, 12) + 4 }]}>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: C.primaryDark }}>{BRAND.brand.name}</Text>
          <View style={h.pill}><Text style={{ fontSize: 12, fontWeight: '800', color: C.deep }}>24x7</Text></View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
          <Icon name={isGps ? 'crosshairs-gps' : 'map-marker-outline'} size={14} color={C.primaryDark} />
          <Text style={{ fontSize: 12, fontWeight: '600', color: C.text2 }} numberOfLines={1}>{activeLocationLabel}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={language === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
        onPress={() => setLanguage(language === 'en' ? 'hi' : 'en')}
        style={h.langBtn}
      >
        <Text style={{ fontSize: 12, fontWeight: '800', color: C.primaryDark }}>{t('languageToggle')}</Text>
      </Pressable>
      {user ? (
        <Pressable accessibilityRole="button" accessibilityLabel="My profile"
          onPress={() => navigation.navigate('Profile')} style={h.avatar}>
          <Text style={{ color: C.white, fontWeight: '800', fontSize: 15 }}>{initials(user.name)}</Text>
        </Pressable>
) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Log in" onPress={() => navigation.navigate('Login')} style={h.login}>
            <Icon name="account-circle-outline" size={18} color={C.primaryDark} />
            <Text style={{ fontWeight: '700', color: C.primaryDark, fontSize: 13 }}>{t('login')}</Text>
          </Pressable>
        )}
    </View>
    {demoMode ? <DemoBanner /> : null}
    </>
  );
}

const typeBadge = (m) => (m.prescriptionRequired ? ['err', 'Rx Required', 'prescription'] : ['ok', 'OTC Safe', null]);

function MedCard({ m, onAskPharmacist }) {
  const { cart, setQty, selectedRetailer, selectRetailer, count } = useApp();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const [showAlternatives, setShowAlternatives] = useState(false);
  const q = cart[m.id] || 0;
  const substitutes = (m.equivalents || []).filter((e) => !e.notOrderable);
  const [tone, label, badgeIcon] = typeBadge(m);
  const off = m.mrpPaise > 0 ? Math.max(0, Math.round((1 - m.finalUnitPricePaise / m.mrpPaise) * 100)) : 0;
  const batchLine = formatBatchExpiry(m.batchNumber, m.expiryDate);
  const expiryDays = daysUntil(m.expiryDate);
  const expirySoon = expiryDays !== null && expiryDays >= 0 && expiryDays <= 30;

  const explainRx = () => {
    notify(
      m.prescriptionRequired ? t('rxBadge') : t('otcBadge'),
      m.prescriptionRequired ? t('rxExplain') : t('otcExplain'),
    );
  };

  const pickAlternative = (candidate) => {
    const switchingStore = selectedRetailer && candidate.retailerId !== selectedRetailer.id && count > 0;
    const title = switchingStore ? t('switchStoreTitle') : q ? 'Switch medicine?' : 'Add alternative?';
    const message = `${
      switchingStore
        ? `${candidate.name} is stocked at ${candidate.retailerName}. Switching stores will replace your current cart.`
        : q
          ? `Replace ${q} × ${m.name} with ${candidate.name} (${candidate.retailerName})?`
          : `Add ${candidate.name} from ${candidate.retailerName}?`
    }\n\n${t('sameCompositionNote')}`;
    confirmAction(title, message, switchingStore ? 'Switch store' : q ? 'Switch' : 'Add', () => {
      if (candidate.retailerId !== selectedRetailer?.id) {
        selectRetailer(candidate.retailerId, { resetCart: true });
        setQty(candidate.id, q || 1, candidate.retailerId);
      } else {
        setQty(candidate.id, (cart[candidate.id] || 0) + (q || 1), candidate.retailerId);
        if (q) setQty(m.id, 0);
      }
    });
  };

  return (
    <Card style={{ marginBottom: 14, padding: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <ProductThumb item={m} size={64} iconSize={30} style={c.thumb} onPress={() => navigation.navigate('ProductDetails', { item: m })} />
        <View style={{ flex: 1 }}>
          {(m.brand || m.pack) ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
              <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: C.primary, letterSpacing: 0.3 }} numberOfLines={2}>
                {m.brand ? m.brand.toUpperCase() : ''}
                {m.pack ? <Text style={{ fontSize: 12, color: C.muted, fontWeight: '600' }}>{m.brand ? `  •  ${m.pack}` : m.pack}</Text> : null}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`${label}. Tap for explanation.`} onPress={explainRx}>
                <Badge text={m.prescriptionRequired ? t('rxBadge') : t('otcBadge')} tone={tone} icon={badgeIcon} />
              </Pressable>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${label}. Tap for explanation.`} onPress={explainRx}>
                <Badge text={m.prescriptionRequired ? t('rxBadge') : t('otcBadge')} tone={tone} icon={badgeIcon} />
              </Pressable>
            </View>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={`View ${m.name} details`} onPress={() => navigation.navigate('ProductDetails', { item: m })}>
            <Text style={{ fontSize: 18, fontWeight: '700', marginTop: 2 }}>{m.name}</Text>
          </Pressable>
          {(m.salt || m.strength || m.dosageForm) ? (
            <Text style={{ fontSize: 13, color: C.text2, marginTop: 2 }}>
              {[m.salt, m.strength, m.dosageForm].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          {batchLine ? (
            <View style={[c.batch, expirySoon && { borderColor: C.warn, backgroundColor: C.warnBg }]}>
              <Icon name={expirySoon ? 'alert-circle-outline' : 'package-variant-closed'} size={14} color={expirySoon ? C.warnText : C.primaryDark} />
              <Text style={{ flex: 1, fontSize: 11, fontWeight: '600', color: expirySoon ? C.warnText : C.text2 }}>
                {batchLine}{expirySoon ? ' · Expiring soon' : ''}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={c.note}>
        <Icon name={m.inStock ? 'check-circle-outline' : 'alert-circle-outline'} size={16} color={m.inStock ? C.deep : C.errText} />
        <Text style={{ fontSize: 12, fontWeight: '600', color: m.inStock ? C.text2 : C.errText, flex: 1 }}>
          {!m.inStock
            ? `${t('outOfStock')} · ${m.retailerName}`
            : m.stockQuantity <= 10
              ? `${t('lowStockLeft', { count: m.stockQuantity })} · ${m.retailerName}`
              : `${t('inStockUnits', { count: m.stockQuantity })} · ${m.retailerName}`}
        </Text>
        {onAskPharmacist ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('askPharmacist')} about ${m.name}`}
            onPress={() => onAskPharmacist(m)}
            style={{ paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryDark }}>{t('askPharmacist')}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
        <View accessibilityLabel={`Price ${inrPaise(m.finalUnitPricePaise)} ${t('priceInclGst')}`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 22, fontWeight: '800' }}>{inrPaise(m.finalUnitPricePaise)}</Text>
            {m.mrpPaise > m.finalUnitPricePaise && (
              <Text style={{ textDecorationLine: 'line-through', color: C.muted, fontSize: 12 }}>{inrPaise(m.mrpPaise)}</Text>
            )}
            {off > 0 && <View style={c.off}><Text style={{ fontSize: 12, fontWeight: '800', color: C.deep }}>{off}% OFF</Text></View>}
          </View>
          <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{t('priceInclGst')}{m.unit ? ` · ${m.unit}` : ''}</Text>
        </View>
        {m.isOutOfStock || m.notOrderable ? (
          <View style={{ backgroundColor: C.well, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 }}>
            <Text style={{ color: C.muted, fontWeight: '700', fontSize: 13 }}>{t(m.isOutOfStock ? 'outOfStock' : 'notOnlineYet')}</Text>
          </View>
        ) : q === 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Add ${m.name} to cart`} style={({ pressed }) => [c.add, { minHeight: 48 }, pressed && { transform: [{ scale: 0.98 }] }]}
            onPress={() => setQty(m.id, 1, m.retailerId)}>
            <Icon name="plus" color={C.white} size={18} />
            <Text style={{ color: C.white, fontWeight: '700', fontSize: 14 }}>{t('addToOrder')}</Text>
          </Pressable>
        ) : (
          <Stepper qty={q} onChange={(n) => setQty(m.id, Math.min(n, m.stockQuantity), m.retailerId)} />
        )}
      </View>

      {substitutes.length > 0 && (
        <View style={c.substitutes}>
          <Pressable accessibilityRole="button" accessibilityLabel="Show same-composition equivalents" onPress={() => setShowAlternatives((v) => !v)} style={c.altToggle}>
            <Icon name="swap-horizontal" size={16} color={C.primaryDark} />
            <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: C.primaryDark }}>
              {substitutes.length} same-composition equivalent{substitutes.length > 1 ? 's' : ''} nearby
            </Text>
            <Icon name={showAlternatives ? 'chevron-up' : 'chevron-down'} size={18} color={C.primaryDark} />
          </Pressable>
          {showAlternatives && (
            <View style={{ gap: 6, marginTop: 6 }}>
              {substitutes.map((candidate) => {
                const savingPaise = m.finalUnitPricePaise - candidate.finalUnitPricePaise;
                return (
                  <Pressable key={`${candidate.retailerId}-${candidate.id}`} accessibilityRole="button"
                    accessibilityLabel={`Switch to ${candidate.name} for ${inrPaise(candidate.finalUnitPricePaise)}`}
                    onPress={() => pickAlternative(candidate)} style={c.substitute}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: C.text, fontWeight: '700', fontSize: 13 }}>{candidate.name}</Text>
                      <Text style={{ color: C.text2, fontSize: 12 }}>
                        {candidate.retailerName}{candidate.distanceKm != null ? ` · ${candidate.distanceKm} km` : ''} · {candidate.inStock ? `${candidate.stockQuantity} in stock` : t('outOfStock')}
                      </Text>
                      {savingPaise > 0 ? (
                        <Text style={{ color: C.deep, fontWeight: '800', fontSize: 12, marginTop: 2 }}>
                          {t('sameMedicineLess', { amount: inrPaise(savingPaise) })}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={{ fontWeight: '800', fontSize: 14 }}>{inrPaise(candidate.finalUnitPricePaise)}</Text>
                  </Pressable>
                );
              })}
              <Text style={{ fontSize: 12, color: C.muted }}>{t('sameCompositionNote')}</Text>
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

const filterIcons = ['view-grid', 'prescription', 'heart-pulse', 'pill', 'medical-bag'];

export function CatalogScreen({ navigation }) {
  const {
    count, subtotalPaise, mrpTotalPaise, areas, areasLoading, selectedArea, selectLiveArea,
    pickedPlace, selectSearchPlace, searchLocationPlaces, activeLocation,
    coords, gpsLookupPending, locationStatus, locationError, isOffline,
    requestGpsLocation, retailers, selectedRetailer, selectRetailer, retailersLoading, retailersError,
    medicines, catalogLoading, catalogError, refreshCatalog, lines, prescription,
  } = useApp();
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [f, setF] = useState(0);
  const [recentSearches, setRecentSearches] = useState(() => loadRecentSearches());
  const [pharmItem, setPharmItem] = useState(null);
  const [pharmOpen, setPharmOpen] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const lastCatalogQueryRef = useRef({ storeId: selectedRetailer?.id || null, q: '' });

  const recordSearch = (term) => {
    const clean = String(term || '').trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      saveRecentSearches(next);
      return next;
    });
  };

  useEffect(() => {
    const storeId = selectedRetailer?.id || null;
    const clean = q.trim();
    if (!storeId) {
      lastCatalogQueryRef.current = { storeId: null, q: '' };
      return undefined;
    }
    if (lastCatalogQueryRef.current.storeId !== storeId) {
      lastCatalogQueryRef.current = { storeId, q: '' };
      if (!clean) return undefined;
    }
    if (clean === lastCatalogQueryRef.current.q) return undefined;
    const timer = setTimeout(() => {
      lastCatalogQueryRef.current = { storeId, q: clean };
      void refreshCatalog(clean);
    }, 250);
    return () => clearTimeout(timer);
  }, [q, selectedRetailer?.id, refreshCatalog]);

  // Stock filled in SM-ERP shows up by itself: every minute, and at once when the customer comes back to the app.
  useEffect(() => {
    const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const refresh = () => { if (!hidden()) void refreshCatalog(lastCatalogQueryRef.current.q, { quiet: true }); };
    const timer = setInterval(refresh, 60_000);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', refresh);
    };
  }, [refreshCatalog]);

  useEffect(() => {
    const clean = placeQuery.trim();
    if (clean.length < 2) {
      setPlaceResults([]);
      setSearchingPlaces(false);
      return undefined;
    }
    let active = true;
    setSearchingPlaces(true);
    const timer = setTimeout(() => {
      searchLocationPlaces(clean)
        .then((res) => { if (active) setPlaceResults(res); })
        .catch(() => { if (active) setPlaceResults([]); })
        .finally(() => { if (active) setSearchingPlaces(false); });
    }, 280);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [placeQuery, searchLocationPlaces]);

  const handleSelectStore = (store) => {
    if (selectedRetailer?.id === store.id) return;
    if (count > 0) {
      confirmAction(
        'Switch pharmacy?',
        `Switching to ${store.pharmacyName} will clear your ${count} item cart from ${selectedRetailer?.pharmacyName || 'the previous pharmacy'}.`,
        'Switch pharmacy',
        () => selectRetailer(store.id, { resetCart: true }),
      );
      return;
    }
    selectRetailer(store.id);
  };

  const list = medicines.filter((m) => {
    const tMatch = fuzzyMatchMedicine(m, q);
    const isDevice = m.isDevice || String(m.category || '').toLowerCase() === 'device';
    const ff = f === 0
      || (f === 1 && m.prescriptionRequired)
      || (f === 2 && String(m.category || '').toLowerCase().includes('chronic'))
      || (f === 3 && !m.prescriptionRequired)
      || (f === 4 && isDevice);
    return tMatch && ff;
  });

  const needsRx = lines.some((l) => l.prescriptionRequired) && !prescription;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header />
      {isOffline ? <OfflineBanner onRetry={() => void refreshCatalog(q.trim())} /> : null}
      <View style={c.stickySearchWrap}>
        <View style={c.search}>
          <Icon name="magnify" color={C.primary} />
          <TextInput
            value={q}
            onChangeText={setQ}
            onSubmitEditing={() => recordSearch(q)}
            placeholder={t('searchPlaceholder')}
            placeholderTextColor={C.muted}
            accessibilityLabel={t('searchPlaceholder')}
            style={{ flex: 1, fontSize: 14, outlineStyle: 'none', paddingVertical: 0 }}
          />
          {q ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQ('')} style={{ padding: 6 }}>
              <Icon name="close-circle" color={C.muted} />
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={t('uploadPrescription')} onPress={() => navigation.navigate('Scanner')} style={c.scanBtn}>
            <Icon name="line-scan" size={20} color={C.primaryDark} />
          </Pressable>
        </View>
        {!q && recentSearches.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 8 }}>
            {recentSearches.map((term) => (
              <Pressable key={term} accessibilityRole="button" onPress={() => setQ(term)} style={c.recentChip}>
                <Icon name="history" size={14} color={C.text2} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: C.text2 }}>{term}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
      <FlatList
        data={list}
        keyExtractor={(m) => `${m.retailerId}-${m.id}`}
        renderItem={({ item }) => (
          <MedCard m={item} onAskPharmacist={(med) => { setPharmItem(med); setPharmOpen(true); }} />
        )}
        contentContainerStyle={{ padding: 16, paddingBottom: count > 0 ? 120 : 32 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            {!q.trim() && f === 0 ? <CareHomeIntro navigation={navigation} /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="map-marker-radius-outline" size={16} color={C.text2} />
                <Text style={{ fontSize: 13, fontWeight: '600', color: C.text2 }}>Delivery location</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={requestGpsLocation} style={c.gpsBtn}>
                <Icon name={locationStatus === 'requesting' || gpsLookupPending ? 'timer-sand' : 'crosshairs-gps'} size={14} color={C.primaryDark} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryDark }}>
                  {gpsLookupPending || locationStatus === 'requesting'
                    ? 'Finding your area…'
                    : coords ? 'Refresh GPS' : 'Use device GPS'}
                </Text>
              </Pressable>
            </View>

            <View style={c.placeSearch}>
              <Icon name="map-search-outline" size={18} color={C.primary} />
              <TextInput
                value={placeQuery}
                onChangeText={setPlaceQuery}
                placeholder="Search area, landmark or 6-digit pin code"
                placeholderTextColor={C.muted}
                style={{ flex: 1, fontSize: 13, outlineStyle: 'none', paddingVertical: 0 }}
              />
              {searchingPlaces ? <ActivityIndicator size="small" color={C.primary} /> : null}
              {placeQuery ? (
                <Pressable accessibilityLabel="Clear area search" onPress={() => { setPlaceQuery(''); setPlaceResults([]); }}>
                  <Icon name="close-circle" size={18} color={C.muted} />
                </Pressable>
              ) : null}
            </View>

            {placeResults.length > 0 && (
              <Card style={{ marginBottom: 12, padding: 6, gap: 4 }}>
                {placeResults.map((place) => (
                  <Pressable
                    key={place.id}
                    accessibilityRole="button"
                    onPress={() => {
                      selectSearchPlace(place);
                      setPlaceQuery('');
                      setPlaceResults([]);
                    }}
                    style={c.placeRow}
                  >
                    <Icon name="map-marker-outline" size={16} color={C.primaryDark} />
                    <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: C.text }} numberOfLines={2}>
                      {place.label}
                    </Text>
                  </Pressable>
                ))}
              </Card>
            )}

            {locationError ? (
              <Text style={{ fontSize: 12, color: C.warnText, marginBottom: 8 }}>{locationError}</Text>
            ) : null}

            {areasLoading ? (
              <View style={{ marginBottom: 12 }}><ActivityIndicator size="small" color={C.primary} /></View>
            ) : areas.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }} style={{ marginBottom: 14 }}>
                {areas.map((area) => {
                  const label = formatAreaLabel(area);
                  const on = activeLocation?.source === 'area'
                    && selectedArea?.name === area.name
                    && selectedArea?.city === area.city;
                  return (
                    <Pressable key={label} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => selectLiveArea(area)}
                      style={[c.locality, on && { backgroundColor: C.primaryDark, borderColor: C.primaryDark }]}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: on ? C.white : C.text2 }}>{label}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {/* Nearby verified pharmacies */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ fontSize: 17, fontWeight: '800', flex: 1 }}>Verified pharmacies near you</Text>
              {retailersLoading ? <ActivityIndicator size="small" color={C.primary} /> : (
                <Text style={{ fontSize: 12, color: C.muted }}>{retailers.length} active store{retailers.length === 1 ? '' : 's'}</Text>
              )}
            </View>

            {retailersError ? (
              <Card style={{ marginBottom: 14, backgroundColor: C.errBg, borderColor: C.err }}>
                <Text style={{ fontSize: 12, color: C.errText }}>{retailersError}</Text>
              </Card>
            ) : !retailersLoading && retailers.length === 0 ? (
              <Card style={{ marginBottom: 14 }}>
                <Text style={{ fontSize: 14, fontWeight: '700' }}>No verified pharmacy within 5 km</Text>
                <Text style={{ fontSize: 12, color: C.text2, marginTop: 4 }}>
                  No verified open pharmacy with active stock is within 5 km of this location. Search another area or pin code, or use device GPS.
                </Text>
              </Card>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 8 }} style={{ marginBottom: 14 }}>
                {retailers.map((store) => {
                  const active = selectedRetailer?.id === store.id;
                  return (
                    <Pressable key={store.id} accessibilityRole="radio" accessibilityState={{ checked: active }}
                      onPress={() => handleSelectStore(store)}
                      style={[c.storeCard, active && c.storeCardOn]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Icon name="check-decagram" size={16} color={active ? C.white : C.primaryDark} />
                        <Text style={{ fontSize: 14, fontWeight: '700', color: active ? C.white : C.text }} numberOfLines={1}>
                          {store.pharmacyName}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 12, color: active ? C.mint : C.text2, marginTop: 3 }} numberOfLines={1}>
                        {store.locality} · {store.distanceKm} km · {store.opensAt}–{store.closesAt}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }} style={{ marginTop: 6, marginBottom: 16 }}>
              {FILTERS.map((x, i) => (
                <Pressable key={x} onPress={() => setF(i)} style={[c.chip, f === i && { backgroundColor: C.primaryDark, borderColor: C.primaryDark }]}>
                  <Icon name={filterIcons[i]} size={16} color={f === i ? C.white : C.text2} />
                  <Text style={{ fontWeight: '700', fontSize: 13, color: f === i ? C.white : C.text2 }}>{x}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ fontSize: 18, fontWeight: '700' }}>
                {selectedRetailer ? `${selectedRetailer.pharmacyName} Inventory` : 'Store Inventory'}
              </Text>
              {catalogLoading ? <ActivityIndicator size="small" color={C.primary} /> : <Badge text="Verified stock" tone="ok" />}
            </View>
            {catalogError ? <Text style={{ color: C.errText, fontSize: 12, marginBottom: 10 }}>{catalogError}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          catalogLoading
            ? (
              <View style={{ paddingTop: 4 }}>
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </View>
            )
            : (
              <Card style={{ alignItems: 'center', padding: 20, gap: 10, marginTop: 8 }}>
                <Icon name="magnify-close" size={32} color={C.primaryDark} />
                <Text style={{ fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{t('emptySearchTitle')}</Text>
                <Text style={{ fontSize: 13, color: C.text2, textAlign: 'center' }}>{t('emptySearchHint')}</Text>
                <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => navigation.navigate('Scanner')}
                    style={[c.add, { flex: 1, justifyContent: 'center', minHeight: 48 }]}
                  >
                    <Icon name="line-scan" size={18} color={C.white} />
                    <Text style={{ color: C.white, fontWeight: '700', fontSize: 13 }}>{t('uploadPrescription')}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => { setPharmItem(null); setPharmOpen(true); }}
                    style={[c.altActionBtn, { flex: 1, minHeight: 48 }]}
                  >
                    <Icon name="stethoscope" size={18} color={C.primaryDark} />
                    <Text style={{ color: C.primaryDark, fontWeight: '700', fontSize: 13 }}>{t('askPharmacist')}</Text>
                  </Pressable>
                </View>
              </Card>
            )
        }
        ListFooterComponent={
          <View style={{ alignItems: 'center', marginTop: 4, marginBottom: 16 }}>
            <Text style={{ textAlign: 'center', fontSize: 12, color: C.muted }}>
              Dispensed only by licensed & verified pharmacies. Prices include store GST.
            </Text>
            {isWebOutsideAndroidApp() && (
              <Pressable accessibilityRole="link" onPress={() => { window.location.href = ANDROID_APP_DOWNLOAD_PATH; }} style={c.getApp}>
                <Icon name="android" size={18} color={C.primaryDark} />
                <Text style={{ fontWeight: '700', color: C.primaryDark, fontSize: 13 }}>Get the Android app</Text>
              </Pressable>
            )}
          </View>
        }
      />

      {count > 0 && (
        <Pressable accessibilityRole="button" style={c.bar} onPress={() => navigation.navigate('Cart')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
            <View style={c.cartIc}>
              <Icon name="shopping-outline" color={C.white} />
              <View style={c.cartCount}><Text style={{ color: C.white, fontSize: 12, fontWeight: '800' }}>{count}</Text></View>
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={{ color: C.white, fontWeight: '700', fontSize: 12 }}>{count} Item{count > 1 ? 's' : ''} · {selectedRetailer?.pharmacyName || 'Pharmacy'}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={{ color: C.white, fontWeight: '800', fontSize: 18 }}>{inrPaise(subtotalPaise)}</Text>
                {mrpTotalPaise > subtotalPaise && <Text style={{ color: C.softMint, fontSize: 12, textDecorationLine: 'line-through' }}>{inrPaise(mrpTotalPaise)}</Text>}
              </View>
            </View>
          </View>
          <View style={c.go}>
            <Text style={{ color: C.white, fontWeight: '700', fontSize: 13 }}>{needsRx ? 'Upload Rx & Checkout' : 'Checkout'}</Text>
            <Icon name="arrow-right" size={18} color={C.white} />
          </View>
        </Pressable>
      )}
      <AskPharmacistModal
        visible={pharmOpen}
        onClose={() => setPharmOpen(false)}
        itemId={pharmItem?.itemId || pharmItem?.id || null}
        itemName={pharmItem?.name || null}
        storeId={selectedRetailer?.id || null}
      />
    </View>
  );
}

const h = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: C.white, borderBottomWidth: 1, borderColor: C.border },
  pill: { backgroundColor: C.mint, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  langBtn: { minWidth: 48, minHeight: 40, borderRadius: 999, backgroundColor: C.teal50, borderWidth: 1, borderColor: C.mint, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.primaryDark, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.mint },
  login: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.teal50, borderWidth: 1, borderColor: C.mint },
});
const c = StyleSheet.create({
  stickySearchWrap: { backgroundColor: C.white, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.border },
  recentChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: C.highlight, borderWidth: 1, borderColor: C.border },
  altActionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.teal50, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingHorizontal: 12 },
  thumb: { width: 64, height: 64, borderRadius: 14, backgroundColor: C.teal50, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.highlight, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginTop: 12 },
  batch: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, alignSelf: 'flex-start', backgroundColor: C.well, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, borderWidth: 1, borderColor: C.border },
  off: { backgroundColor: C.okBg, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.primaryDark, height: 44, paddingHorizontal: 16, borderRadius: 12 },
  substitutes: { borderTopWidth: 1, borderColor: C.border, marginTop: 12, paddingTop: 8 },
  altToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  substitute: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.teal50, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  gpsBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.teal50, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: C.mint },
  placeSearch: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.white, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, height: 44, marginBottom: 10 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 8 },
  locality: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: C.input, borderWidth: 1, borderColor: C.input },
  storeCard: { minWidth: 210, maxWidth: 260, backgroundColor: C.white, borderRadius: 16, borderWidth: 1.5, borderColor: C.border, padding: 12 },
  storeCardOn: { backgroundColor: C.primaryDark, borderColor: C.primaryDark },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.border, paddingLeft: 14, paddingRight: 6, height: 54 },
  scanBtn: { width: 42, height: 42, borderRadius: 10, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.border },
  bar: { position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: C.text, borderRadius: 18, padding: 10, paddingLeft: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, ...shadow2 },
  cartIc: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.primaryDark, alignItems: 'center', justifyContent: 'center' },
  cartCount: { position: 'absolute', top: -6, left: -6, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.text, paddingHorizontal: 3 },
  go: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.primaryDark, paddingHorizontal: 14, height: 46, borderRadius: 12 },
  getApp: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingVertical: 8, paddingHorizontal: 12 },
});

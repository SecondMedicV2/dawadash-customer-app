import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Badge, Btn, Card, Footer, Icon, notify, Text, TextInput, T } from '../ui';
import { Header } from './Catalog';
import { LabBookingList, LabBookingSheet, Sheet } from './LabBookings';
import { customerApi, inrPaise } from '../apiClient';
import { useApp } from '../store';
import { useRequireLogin } from '../useRequireLogin';
import { CHECKUP_PACKAGES, LAB_TESTS, POPULAR_CHECKUPS, RATES_CHECKED_ON, searchLabItems } from '../labCatalog';
import { labKind } from '../labKind.mjs';
import { Drawing } from '../components/Drawing';
import { SortMenu } from '../components/SortMenu';
import { bookedFirst, labSortKeys, sortLabItems } from '../sorting.mjs';
import { C } from '../theme';

const rupees = (amount) => inrPaise(amount * 100);
const PAGE_SIZE = 24;
const SORT_NAMES = {
  popular: 'Popular', priceLow: 'Price: low to high', priceHigh: 'Price: high to low', discount: 'Biggest discount', fastest: 'Fastest report', mostTests: 'Most tests included',
};
const MAX_TESTS = 20; // the API's limit for one booking
const ratesDate = new Date(`${RATES_CHECKED_ON}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const testCountText = (item) => (item.testCount === 1 ? '1 test' : `${item.testCount} tests`);

function PriceLine({ item, size = 17 }) {
  return (
    <View accessible accessibilityLabel={`Price ${rupees(item.price)}, MRP ${rupees(item.mrp)}`} style={s.priceLine}>
      <Text style={{ fontSize: size, fontWeight: '800', color: C.primaryDark }}>{rupees(item.price)}</Text>
      {item.percentOff > 0 && <Text style={s.mrp}>{rupees(item.mrp)}</Text>}
    </View>
  );
}

/** Adds a test to the booking, or takes it out again. A few tests need a visit to the lab, so they cannot be booked here. */
function AddButton({ item, added, onToggle, style }) {
  if (!item.homeCollection) return <Btn small variant="soft" disabled title="Only at the lab" accessibilityLabel={`${item.name} is done only at the lab`} style={style} />;
  return <Btn small variant={added ? 'soft' : 'primary'} icon={added ? 'check' : 'plus'} title={added ? 'Added' : 'Add'} accessibilityLabel={`${added ? 'Remove' : 'Add'} ${item.name}`} onPress={() => onToggle(item)} style={style} />;
}

function LabTile({ item, added, onOpen, onToggle }) {
  return (
    <Card style={s.tile}>
      <Pressable accessibilityRole="button" accessibilityLabel={`See what ${item.name} includes`} onPress={() => onOpen(item)} style={{ flex: 1, gap: 6 }}>
        <View style={s.tileTop}>
          <View style={s.tileIcon}>
            <Drawing name={labKind(item)} size={42} />
          </View>
          {item.percentOff > 0 && <Badge text={`${item.percentOff}% off`} tone="ok" />}
        </View>
        <Text numberOfLines={3} style={{ fontSize: 14, fontWeight: '700', lineHeight: 19 }}>{item.name}</Text>
        <Text style={s.tileMeta}>{testCountText(item)} · {item.fasting ? 'Fasting' : 'No fasting'}</Text>
        <Text style={s.tileMeta}>Report in {item.reportTime}</Text>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}><PriceLine item={item} /></View>
      </Pressable>
      <AddButton item={item} added={added} onToggle={onToggle} style={{ minHeight: 44 }} />
    </Card>
  );
}

function LabGrid({ items, chosen, perRow, onOpen, onToggle }) {
  const rows = [];
  for (let i = 0; i < items.length; i += perRow) rows.push(items.slice(i, i + perRow));
  return (
    <View style={{ gap: 12 }}>
      {rows.map((row) => (
        <View key={row[0].id} style={{ flexDirection: 'row', gap: 12 }}>
          {row.map((item) => <LabTile key={item.id} item={item} added={chosen.includes(item)} onOpen={onOpen} onToggle={onToggle} />)}
          {Array.from({ length: perRow - row.length }, (_, i) => <View key={i} style={s.tileGap} />)}
        </View>
      ))}
    </View>
  );
}

/** Every test inside a package, with Thyrocare's rate for each one that can be booked separately. */
function IncludedTests({ item }) {
  return item.groups.map((group) => (
    <View key={group.name} style={s.group}>
      <View style={s.groupHead}>
        <Drawing name={labKind(group)} size={26} />
        <Text style={{ flex: 1, fontSize: 14, fontWeight: '700' }}>{group.name} ({group.tests.length})</Text>
        {group.price != null && <Text style={{ fontSize: 14, fontWeight: '800', color: C.primaryDark }}>{rupees(group.price)}</Text>}
      </View>
      {group.tests.map((test, i) => (
        <View key={`${test.name}-${i}`} style={s.includedRow}>
          <Text style={{ flex: 1, fontSize: 13, color: C.text2 }}>{test.name}</Text>
          <Text style={{ fontSize: 13, fontWeight: '600', color: test.price == null ? C.muted : C.text }}>
            {test.price == null ? 'Not sold alone' : rupees(test.price)}
          </Text>
        </View>
      ))}
    </View>
  ));
}

export function LabsScreen({ route }) {
  const requireLogin = useRequireLogin();
  const [tab, setTab] = useState('home');
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [chosen, setChosen] = useState([]);
  const [details, setDetails] = useState(null);
  const [booking, setBooking] = useState(false);
  const { width } = useWindowDimensions();
  const perRow = Math.min(4, Math.max(2, Math.floor((width - 20) / 190)));
  const searching = query.trim().length > 0;
  const { demoMode } = useApp();
  const [sort, setSort] = useState('popular');
  const [bookedIds, setBookedIds] = useState([]);
  useEffect(() => {
    // Without an answer the list starts with the tests Thyrocare features.
    if (!demoMode) customerApi.getPopularLabItems().then(({ itemIds }) => setBookedIds(itemIds || [])).catch(() => {});
  }, [demoMode]);
  const sortKeys = labSortKeys(tab === 'packages');
  const sortKey = sortKeys.includes(sort) ? sort : 'popular';
  const foundTests = useMemo(() => sortLabItems(searchLabItems(bookedFirst(LAB_TESTS, bookedIds), query), sortKey), [query, bookedIds, sortKey]);
  const foundPackages = useMemo(() => sortLabItems(searchLabItems(bookedFirst(CHECKUP_PACKAGES, bookedIds), query), sortKey), [query, bookedIds, sortKey]);

  // A lab notification opens the bookings.
  const showBookings = route.params?.showBookings;
  const [shownFor, setShownFor] = useState(null);
  if (showBookings && showBookings !== shownFor) {
    setShownFor(showBookings);
    setTab('reports');
  }

  const toggle = (item) => {
    if (chosen.includes(item)) setChosen(chosen.filter((i) => i !== item));
    else if (chosen.length >= MAX_TESTS) notify('Too many tests', `One booking can have up to ${MAX_TESTS} tests.`);
    else setChosen([...chosen, item]);
  };

  const openTab = (key) => {
    setTab(key);
    setShown(PAGE_SIZE);
  };

  const search = (text) => {
    setQuery(text);
    setShown(PAGE_SIZE);
  };

  const booked = (b) => {
    setBooking(false);
    setChosen([]);
    openTab('reports');
    notify('Booking sent', `${b.bookingNumber} is booked. We will confirm the technician soon and notify you here.`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 80 }}>
        <View style={{ gap: 12 }}>
          <View style={s.tabRow}>
            {[['home', 'Lab tests', 'flask-outline'], ['packages', 'Packages', 'clipboard-check-outline'], ['reports', 'My bookings', 'file-document-outline']].map(([key, label, icon]) => (
              <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} aria-selected={tab === key} onPress={() => openTab(key)} style={[s.tab, tab === key && s.tabActive]}>
                {width >= 430 && <Icon name={icon} size={17} color={tab === key ? C.white : C.muted} />}
                <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: tab === key ? C.white : C.text2 }}>{label}</Text>
              </Pressable>
            ))}
          </View>

          {tab !== 'reports' && (
            <View style={{ gap: 14 }}>
              <View style={[s.search, searchFocused && { borderColor: C.primary, borderWidth: 2 }]}>
                <Icon name="magnify" size={20} color={C.muted} />
                <TextInput value={query} onChangeText={search} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} accessibilityLabel="Search lab tests and packages"
                  placeholder="Search a test or package" placeholderTextColor={C.muted} style={s.searchInput} />
                {searching && (
                  <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => search('')} style={s.close}>
                    <Icon name="close" size={18} color={C.text2} />
                  </Pressable>
                )}
              </View>

              <SortMenu title="Sort by" options={sortKeys.map((key) => [key, SORT_NAMES[key]])} value={sortKey} onChange={(key) => { setSort(key); setShown(PAGE_SIZE); }} />

              {tab === 'home' && !searching && sortKey === 'popular' && (
                <View style={{ gap: 12 }}>
                  <View style={s.sectionHead}>
                    <Text accessibilityRole="header" style={s.sectionTitle}>Popular packages</Text>
                    <Pressable accessibilityRole="button" onPress={() => openTab('packages')} style={s.link}>
                      <Text style={s.linkText}>See all {CHECKUP_PACKAGES.length}</Text>
                    </Pressable>
                  </View>
                  <LabGrid items={POPULAR_CHECKUPS} chosen={chosen} perRow={perRow} onOpen={setDetails} onToggle={toggle} />
                </View>
              )}

              {(() => {
                const items = tab === 'packages' ? foundPackages : foundTests;
                const others = tab === 'packages' ? foundTests : foundPackages;
                const otherName = tab === 'packages' ? 'lab tests' : 'packages';
                const title = tab === 'packages' ? 'Health checkup packages' : 'All lab tests';
                return (
                  <View style={{ gap: 12 }}>
                    <Text accessibilityRole="header" style={s.sectionTitle}>{title} ({items.length})</Text>
                    {items.length === 0 && <T>Nothing here matches “{query.trim()}”.</T>}
                    <LabGrid items={items.slice(0, shown)} chosen={chosen} perRow={perRow} onOpen={setDetails} onToggle={toggle} />
                    {items.length > shown && (
                      <Btn variant="outline" title={`Show more (${items.length - shown} left)`} onPress={() => setShown((n) => n + PAGE_SIZE)} />
                    )}
                    {searching && others.length > 0 && (
                      <Btn variant="soft" title={`See ${others.length} matching ${otherName}`} onPress={() => openTab(tab === 'packages' ? 'home' : 'packages')} />
                    )}
                  </View>
                );
              })()}

              <Text style={{ fontSize: 12, color: C.text2, lineHeight: 18 }}>
                Thyrocare rates for customers, checked on {ratesDate}. Prices can change and may differ by PIN code.
              </Text>
            </View>
          )}

          {tab === 'reports' && <LabBookingList onBrowse={() => openTab('home')} />}
        </View>
      </ScrollView>

      {tab !== 'reports' && chosen.length > 0 && (
        <Footer>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: C.primaryDark }}>{rupees(chosen.reduce((sum, i) => sum + i.price, 0))}</Text>
              <Text style={s.tileMeta}>{chosen.length} selected</Text>
            </View>
            <Btn variant="outline" title="Clear" accessibilityLabel="Remove all selected tests" onPress={() => setChosen([])} style={{ minHeight: 48 }} />
            <Btn title="Book" accessibilityLabel="Book selected tests" onPress={() => { if (requireLogin('Log in to book a lab test or checkup package.')) setBooking(true); }} style={{ minHeight: 48, minWidth: 110 }} />
          </View>
        </Footer>
      )}
      {booking && <LabBookingSheet items={chosen} onClose={() => setBooking(false)} onBooked={booked} />}
      {details && (
        <Sheet
          title={details.name}
          onClose={() => setDetails(null)}
          footer={(
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}><PriceLine item={details} size={20} /></View>
              <AddButton item={details} added={chosen.includes(details)} onToggle={(item) => { toggle(item); setDetails(null); }} style={{ flex: 1, minHeight: 48 }} />
            </View>
          )}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[s.tileIcon, s.detailIcon]}><Drawing name={labKind(details)} size={56} /></View>
            <Text style={{ flex: 1, fontSize: 13, color: C.text2, lineHeight: 19 }}>
              {testCountText(details)} · {details.sample} · {details.fasting ? 'Fast for 10–12 hours' : 'No fasting needed'} · Report in {details.reportTime}
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: C.muted }}>Thyrocare name: {details.labName}</Text>
          {details.groups.length > 0 && (
            <Text style={{ fontSize: 12, color: C.text2 }}>Each rate below is what Thyrocare charges for that test booked separately.</Text>
          )}
          <IncludedTests item={details} />
        </Sheet>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 2 },
  tab: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 6, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.white },
  tabActive: { backgroundColor: C.primaryDark, borderColor: C.primaryDark },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, minHeight: 46, backgroundColor: C.white, borderRadius: 12, borderWidth: 1, borderColor: C.border },
  searchInput: { flex: 1, minWidth: 0, height: 42, fontSize: 14, color: C.text, outlineStyle: 'none' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 13, fontWeight: '700', color: C.primaryDark },
  tile: { flex: 1, minWidth: 0, padding: 12, gap: 10 },
  // Same side padding and border as a tile, so a short last row lines up with the rows above.
  tileGap: { flex: 1, paddingHorizontal: 13 },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileIcon: { width: 56, height: 56, borderRadius: 14, backgroundColor: C.teal50, alignItems: 'center', justifyContent: 'center' },
  detailIcon: { width: 76, height: 76 },
  tileMeta: { fontSize: 12, color: C.text2, lineHeight: 17 },
  priceLine: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 6 },
  mrp: { fontSize: 12, color: C.muted, textDecorationLine: 'line-through' },
  group: { borderWidth: 1, borderColor: C.border, borderRadius: 12, overflow: 'hidden' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: C.teal50 },
  includedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});

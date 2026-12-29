import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Modal, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/store';
import { customerApi } from './src/apiClient';
import { I18nProvider, useTranslation } from './src/i18n';
import { demoModeEnabled } from './src/localData';
import { localCustomerApi } from './src/localCustomerApi';
import { onPushOpen, takeLaunchPush } from './src/push';
import { useFonts } from 'expo-font';
import { FONTS } from './src/fonts';
import { BRAND, C, F } from './src/theme';
import { Btn, closeActiveModal, Icon, isModalOpen, ModalHost, showExitConfirmation, Text, TextInput } from './src/ui';
import { LoginScreen, OtpScreen } from './src/screens/Auth';
import { CatalogScreen } from './src/screens/Catalog';
import { CartScreen } from './src/screens/Cart';
import { OrdersScreen } from './src/screens/Orders';
import { OrderDetailsScreen } from './src/screens/OrderDetails';
import { RefillsScreen } from './src/screens/Refills';
import { LabsScreen } from './src/screens/Labs';
import { LabPaymentOverlay } from './src/screens/LabBookings';
import { ProductDetailsScreen } from './src/screens/ProductDetails';
import { ScannerScreen } from './src/screens/Misc';
import { ProfileScreen } from './src/screens/Profile';
import { CreatePasswordOverlay } from './src/components/PasswordForm';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

import { linking } from './src/navigationConfig.mjs';

// Screens fade in, unless the customer asked their phone for less motion.
const calmMotion = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const slideIn = Platform.OS === 'web' && !calmMotion ? {
  animationKeyframes: { from: { opacity: 0, transform: 'translateX(24px)' }, to: { opacity: 1, transform: 'none' } },
  animationDuration: '200ms',
  animationTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
} : undefined;

// Primary tabs: Medicines, Labs, Cart, Orders, Profile.
function Tabs() {
  const { count } = useApp();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const icons = {
    Medicines: 'medical-bag',
    'Lab Tests': 'flask-outline',
    Cart: 'shopping-outline',
    Orders: 'clipboard-check-outline',
    Profile: 'account-circle-outline',
  };
  const labels = {
    Medicines: t('tabMedicines'),
    Labs: 'Labs',
    Cart: t('tabCart'),
    Orders: t('tabOrders'),
    Profile: t('tabProfile'),
  };
  return (
    <Tab.Navigator
      backBehavior="history"
      screenOptions={({ route }) => ({
        animation: calmMotion ? 'none' : 'fade',
        headerShown: false,
        tabBarActiveTintColor: C.primaryDark,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontSize: width < 360 ? 10 : 11, fontFamily: F.b7, marginTop: 1 },
        tabBarAccessibilityLabel: labels[route.name] || route.name,
        tabBarIcon: ({ color, focused }) => (
          <View style={{
            alignItems: 'center', justifyContent: 'center', width: 48, height: 30,
            borderRadius: 16, backgroundColor: focused ? C.mint : 'transparent',
          }}>
            <Icon name={icons[route.name]} color={color} size={22} />
          </View>
        ),
        tabBarStyle: {
          height: 70,
          paddingBottom: 8,
          paddingTop: 6,
          borderTopColor: C.border,
          borderTopWidth: 1,
          backgroundColor: C.white,
          elevation: 8,
          shadowColor: C.black,
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
        },
        tabBarBadgeStyle: { backgroundColor: C.primaryDark, fontFamily: F.b7, fontSize: 12 },
      })}
    >
      <Tab.Screen name="Medicines" component={CatalogScreen} options={{ tabBarLabel: labels.Medicines }} />
      <Tab.Screen name="Lab Tests" component={LabsScreen} options={{ tabBarLabel: labels.Labs }} />
      <Tab.Screen name="Cart" component={CartScreen} options={{ tabBarLabel: labels.Cart, tabBarBadge: count || undefined }} />
      <Tab.Screen name="Orders" component={OrdersScreen} options={{ tabBarLabel: labels.Orders }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarLabel: labels.Profile }} />
    </Tab.Navigator>
  );
}

const hdr = {
  headerTintColor: C.text,
  headerStyle: { backgroundColor: C.white },
  headerTitleStyle: { fontFamily: F.h7, fontSize: 17 },
  headerShadowVisible: false,
  headerBackTitleVisible: false,
};

function MandatoryPhoneOverlay() {
  const { user, updateProfile, logout } = useApp();
  const defaultNames = [`${BRAND.brand.name} Customer`, `${BRAND.brand.name} User`, user?.email].filter(Boolean);
  const initialName = user?.fullName && !defaultNames.includes(user.fullName)
    ? user.fullName
    : '';
  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialName && !fullName) setFullName(initialName);
  }, [initialName]);

  const missingPhone = Boolean(user && !/^\d{10}$/.test(String(user.rawPhone || '')));
  if (!missingPhone) return null;

  const save = async () => {
    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      setErr('Enter your full name.');
      return;
    }
    const clean = phone.replace(/\D/g, '');
    if (!/^\d{10}$/.test(clean)) {
      setErr('Enter a valid 10-digit mobile number.');
      return;
    }
    setErr('');
    setBusy(true);
    try {
      await updateProfile({ fullName: cleanName, phone: clean });
      setPhone('');
    } catch (e) {
      setErr(e?.message || 'Could not save details.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: C.white, borderRadius: 20, padding: 22, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="phone-check-outline" size={24} color={C.primaryDark} />
            <Text style={{ fontSize: 18, fontFamily: F.h7, color: C.text }}>Complete Your Details</Text>
          </View>
          <Text style={{ fontSize: 13, color: C.text2, lineHeight: 19 }}>
            Enter your full name and 10-digit mobile number so the pharmacy and rider can contact you about deliveries. (Not used for login.)
          </Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your full name"
            placeholderTextColor={C.muted}
            style={{
              backgroundColor: C.highlight, borderRadius: 12, borderWidth: 1, borderColor: C.border,
              paddingHorizontal: 14, height: 46, fontSize: 15, color: C.text,
            }}
          />
          <TextInput
            value={phone}
            onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit phone number"
            keyboardType="phone-pad"
            maxLength={10}
            placeholderTextColor={C.muted}
            style={{
              backgroundColor: C.highlight, borderRadius: 12, borderWidth: 1, borderColor: C.border,
              paddingHorizontal: 14, height: 46, fontSize: 15, color: C.text,
            }}
          />
          {err ? <Text style={{ fontSize: 12, color: C.errText, fontWeight: '600' }}>{err}</Text> : null}
          <Btn title={busy ? 'Saving…' : 'Save & Continue'} disabled={busy} onPress={() => { void save(); }} />
          <Pressable accessibilityRole="button" onPress={() => { void logout(); }} style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.muted }}>Log out and use another account</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// Guests land on the catalog; Login/Otp open on top only when an action needs an account.
function Root() {
  const { t } = useTranslation();
  return (
    <Stack.Navigator
      screenOptions={{
        ...hdr,
        animation: 'slide_from_right',
        contentStyle: slideIn,
      }}
      initialRouteName="Main"
    >
      <Stack.Screen name="Main" component={Tabs} options={{ headerShown: false, contentStyle: undefined }} />
      <Stack.Screen name="Scanner" component={ScannerScreen} options={{ title: t('screenUploadRx'), presentation: 'modal' }} />
      <Stack.Screen name="Refills" component={RefillsScreen} options={{ title: t('screenMyMedicines') }} />
      <Stack.Screen name="Labs" component={LabsScreen} options={{ title: 'Lab Tests' }} />
      <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} options={{ title: 'Product details', headerShown: false }} />
      <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} options={{ title: t('screenOrderDetails') }} />
      <Stack.Screen name="Login" component={LoginScreen} options={{ title: t('login') }} />
      <Stack.Screen name="Otp" component={OtpScreen} options={{ title: t('screenEmailSignIn') }} />
    </Stack.Navigator>
  );
}

export default function App() {
  const [demoMode] = useState(demoModeEnabled); // once: the address bar loses ?demo=1 on the first tab change
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const [waitedForFonts, setWaitedForFonts] = useState(false);
  const ready = fontsLoaded || Boolean(fontError) || waitedForFonts;
  // A slow network must not keep the shop closed: after 3 seconds it opens with the phone's own font.
  useEffect(() => {
    const timer = setTimeout(() => setWaitedForFonts(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  // The grey outline in public/index.html stands in for the page until this first drawing is on screen.
  useEffect(() => {
    if (ready && typeof document !== 'undefined') document.getElementById('boot')?.remove();
  }, [ready]);

  const navigationRef = useNavigationContainerRef();

  const openOrdersFromPush = useCallback((data) => {
    if (!navigationRef.isReady()) return false;
    if (data?.orderId && ['ORDER_MESSAGE', 'PHARMACIST_REPLY'].includes(data.eventType)) {
      navigationRef.navigate('OrderDetails', { orderId: data.orderId, openChat: data.notificationId || Date.now() });
      return true;
    }
    if (data?.eventType === 'CART_MESSAGE') {
      navigationRef.navigate('Main', { screen: 'Cart', params: { openChat: data.notificationId || Date.now() } });
      return true;
    }
    if (data?.orderId && data.eventType === 'DELIVERY_PROBLEM') {
      navigationRef.navigate('OrderDetails', { orderId: data.orderId });
      return true;
    }
    if (data?.eventType === 'PHARMACIST_REPLY') {
      navigationRef.navigate('Main', { screen: 'Profile' });
      return true;
    }
    if (data?.eventType === 'REFILL_REMINDER') {
      navigationRef.navigate('Refills');
      return true;
    }
    if (data?.labBookingId) {
      navigationRef.navigate('Main', { screen: 'Lab Tests', params: { showBookings: data.notificationId || Date.now() } });
      return true;
    }
    if (!data?.orderId) return false;
    navigationRef.navigate('Main', {
      screen: 'Orders',
      params: { highlightOrderId: data.orderId, highlightProposalId: data.proposalId || null },
    });
    return true;
  }, [navigationRef]);

  useEffect(() => {
    return onPushOpen((data) => {
      openOrdersFromPush(data);
    });
  }, [openOrdersFromPush]);

  useEffect(() => {
    const handleBack = () => {
      // 1. If an in-app dialog or modal is open, dismiss it
      if (isModalOpen()) {
        closeActiveModal();
        return true;
      }

      // 2. If stack navigator can go back (e.g. from Scanner, Refills, Login, Otp), pop one screen
      if (navigationRef.isReady() && navigationRef.canGoBack()) {
        navigationRef.goBack();
        return true;
      }

      // 3. If tab navigator is on a secondary tab (Cart, Orders, Profile), navigate back to Medicines tab
      if (navigationRef.isReady()) {
        const currentRoute = navigationRef.getCurrentRoute()?.name;
        if (currentRoute && currentRoute !== 'Medicines' && ['Cart', 'Orders', 'Profile', 'Lab Tests'].includes(currentRoute)) {
          navigationRef.navigate('Medicines');
          return true;
        }
      }

      // 4. We are at root (Medicines tab, empty stack, no modal).
      // Check if running inside our native Android wrapper:
      const isAndroidShell = typeof navigator !== 'undefined' && navigator.userAgent && navigator.userAgent.includes(`${BRAND.brand.name}Android`);
      if (isAndroidShell) {
        // Return false so native MainActivity can show the native AlertDialog!
        return false;
      }

      // In browser/PWA (standalone web): show native-styled in-app exit confirmation dialog!
      showExitConfirmation(() => {
        try { window.close(); } catch (_) {}
      });
      return true;
    };

    if (typeof window !== 'undefined') {
      window.handleHardwareBack = handleBack;
    }

    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => {
      sub.remove();
      if (typeof window !== 'undefined') {
        window.handleHardwareBack = undefined;
      }
    };
  }, [navigationRef]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AppProvider api={demoMode ? localCustomerApi : customerApi} demoMode={demoMode}>
          <NavigationContainer
            ref={navigationRef}
            linking={linking}
            onReady={() => {
              const launch = takeLaunchPush();
              if (launch) openOrdersFromPush(launch);
            }}
          >
            <StatusBar style={BRAND.brand.theme.statusBarStyle} />
            <Root />
            <MandatoryPhoneOverlay />
            <CreatePasswordOverlay />
            <LabPaymentOverlay />
            <ModalHost />
          </NavigationContainer>
        </AppProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

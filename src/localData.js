export const DEMO_MODE_KEY = 'dd_demo_mode';
export const DEMO_STATE_KEY = 'dd_demo_state_v1';

export const DEMO_USER = {
  id: 'demo-user',
  fullName: 'Demo Patient',
  name: 'Demo Patient',
  email: 'demo@dawadash.test',
  phone: '+91 90000 00000',
  rawPhone: '9000000000',
};

export const DEMO_AREAS = [
  {
    id: 'area-demo',
    name: 'Indiranagar',
    city: 'Bengaluru',
    pincode: '560038',
    lat: 12.9716,
    lng: 77.6412,
  },
];

export const DEMO_RETAILER = {
  id: 'store-demo',
  pharmacyName: 'DawaDash Demo Pharmacy',
  address: '100 Main Road, Indiranagar',
  locality: 'Indiranagar',
  city: 'Bengaluru',
  pincode: '560038',
  latitude: 12.9716,
  longitude: 77.6412,
  distanceKm: 0.8,
  opensAt: '9:00 AM',
  closesAt: '10:00 PM',
  phone: '+919000000000',
  isVerified: true,
};

export const DEMO_ADDRESS = {
  id: 'addr-demo',
  label: 'Home',
  addressLine: '12 Example Street',
  locality: 'Indiranagar',
  city: 'Bengaluru',
  pincode: '560038',
  latitude: 12.9716,
  longitude: 77.6412,
  isDefault: true,
};

export const MEDICINES = [
  {
    id: 'm1',
    itemId: 'm1',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'Micro Labs Ltd',
    pack: 'Strip of 15 Tabs',
    name: 'Dolo 650mg Tablet',
    salt: 'Paracetamol 650mg',
    strength: '650mg',
    dosageForm: 'Tablet',
    category: 'acute',
    type: 'Rx',
    prescriptionRequired: true,
    stockQuantity: 85,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 3350,
    sellingPricePaise: 2750,
    finalUnitPricePaise: 2750,
    gstRatePercent: 12,
    unit: '₹1.83 / tablet',
    icon: 'pill',
    batchNumber: 'EXP-1001',
    expiryDate: '2027-08-31',
  },
  {
    id: 'm2',
    itemId: 'm2',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'USV Private Ltd',
    pack: 'Strip of 20 Tabs',
    name: 'Glycomet 500 SR',
    salt: 'Metformin 500mg (Prolonged-Release)',
    strength: '500mg',
    dosageForm: 'Tablet',
    category: 'chronic',
    type: 'Rx',
    prescriptionRequired: true,
    stockQuantity: 42,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 5200,
    sellingPricePaise: 4280,
    finalUnitPricePaise: 4280,
    gstRatePercent: 12,
    unit: '₹2.14 / tablet',
    icon: 'pill',
    batchNumber: 'CHRON-2201',
    expiryDate: '2028-03-31',
  },
  {
    id: 'm3',
    itemId: 'm3',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'GSK India',
    pack: 'Strip of 10 Tabs',
    name: 'Augmentin 625 Duo',
    salt: 'Amoxicillin (500mg) + Clavulanic Acid (125mg)',
    strength: '625mg',
    dosageForm: 'Tablet',
    category: 'acute',
    type: 'Rx',
    prescriptionRequired: true,
    stockQuantity: 18,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 22300,
    sellingPricePaise: 17850,
    finalUnitPricePaise: 17850,
    gstRatePercent: 12,
    unit: '₹17.85 / tablet',
    icon: 'pill',
    batchNumber: 'ABX-3301',
    expiryDate: '2027-11-30',
  },
  {
    id: 'm4',
    itemId: 'm4',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'Torrent Pharma',
    pack: 'Strip of 15 Tabs',
    name: 'Shelcal 500 Tablet',
    salt: 'Calcium Carbonate (500mg) + Vit D3 (250 IU)',
    strength: '500mg',
    dosageForm: 'Tablet',
    category: 'otc',
    type: 'OTC',
    prescriptionRequired: false,
    stockQuantity: 64,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 13200,
    sellingPricePaise: 10850,
    finalUnitPricePaise: 10850,
    gstRatePercent: 12,
    unit: '₹7.23 / tablet',
    icon: 'bone',
    batchNumber: 'CAL-4401',
    expiryDate: '2029-01-31',
  },
  {
    id: 'm5',
    itemId: 'm5',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'Dabur India',
    pack: '100ml Syrup Bottle',
    name: 'Dabur Honitus Herbal',
    salt: 'Tulsi, Mulethi, Banapsha & Honey',
    strength: '100ml',
    dosageForm: 'Syrup',
    category: 'ayurvedic',
    type: 'Ayurvedic',
    prescriptionRequired: false,
    stockQuantity: 30,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 11500,
    sellingPricePaise: 9500,
    finalUnitPricePaise: 9500,
    gstRatePercent: 12,
    unit: '₹0.95 / ml',
    icon: 'leaf',
    batchNumber: 'AYR-5501',
    expiryDate: '2028-06-30',
  },
  {
    id: 'm6',
    itemId: 'm6',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'GSK India',
    pack: 'Strip of 10 Tabs',
    name: 'Crocin 650mg Tablet',
    salt: 'Paracetamol 650mg',
    strength: '650mg',
    dosageForm: 'Tablet',
    category: 'acute',
    type: 'Rx',
    prescriptionRequired: true,
    stockQuantity: 90,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 2900,
    sellingPricePaise: 2450,
    finalUnitPricePaise: 2450,
    gstRatePercent: 12,
    unit: '₹2.45 / tablet',
    icon: 'pill',
    batchNumber: 'CRO-6601',
    expiryDate: '2027-09-30',
  },
  {
    id: 'm7',
    itemId: 'm7',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'GSK India',
    pack: 'Strip of 15 Tabs',
    name: 'Calpol 650mg Tablet',
    salt: 'Paracetamol 650mg',
    strength: '650mg',
    dosageForm: 'Tablet',
    category: 'acute',
    type: 'Rx',
    prescriptionRequired: true,
    stockQuantity: 55,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 3700,
    sellingPricePaise: 3100,
    finalUnitPricePaise: 3100,
    gstRatePercent: 12,
    unit: '₹2.07 / tablet',
    icon: 'pill',
    batchNumber: 'CALP-7701',
    expiryDate: '2028-01-31',
  },
  {
    id: 'm8',
    itemId: 'm8',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'Alembic Pharma',
    pack: 'Strip of 5 Tabs',
    name: 'Azithral 500mg Tablet',
    salt: 'Azithromycin (500mg)',
    strength: '500mg',
    dosageForm: 'Tablet',
    category: 'acute',
    type: 'Rx',
    prescriptionRequired: true,
    stockQuantity: 0,
    inStock: false,
    isOutOfStock: true,
    mrpPaise: 13200,
    sellingPricePaise: 11900,
    finalUnitPricePaise: 11900,
    gstRatePercent: 12,
    unit: '₹23.80 / tablet',
    icon: 'pill',
    batchNumber: 'AZI-8801',
    expiryDate: '2027-07-31',
  },
  {
    id: 'm11',
    itemId: 'm11',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'Omron Healthcare',
    pack: '1 Unit',
    name: 'Upper Arm Blood Pressure Monitor',
    salt: 'Automatic blood pressure monitor',
    strength: 'Clinically validated',
    dosageForm: 'Electronic device',
    category: 'device',
    type: 'Device',
    prescriptionRequired: false,
    stockQuantity: 12,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 199900,
    sellingPricePaise: 129900,
    finalUnitPricePaise: 129900,
    gstRatePercent: 18,
    unit: '₹1,299 / device',
    icon: 'heart-pulse',
    isDevice: true,
    batchNumber: 'DEV-BP-01',
    expiryDate: '2029-12-31',
  },
  {
    id: 'm12',
    itemId: 'm12',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'Accu-Chek',
    pack: '1 Unit',
    name: 'Blood Glucose Meter',
    salt: 'Glucose monitoring system',
    strength: 'USB/charging cable included',
    dosageForm: 'Electronic device',
    category: 'device',
    type: 'Device',
    prescriptionRequired: false,
    stockQuantity: 9,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 149900,
    sellingPricePaise: 99900,
    finalUnitPricePaise: 99900,
    gstRatePercent: 18,
    unit: '₹999 / device',
    icon: 'medical-bag',
    isDevice: true,
    batchNumber: 'DEV-GM-02',
    expiryDate: '2029-10-31',
  },
  {
    id: 'm13',
    itemId: 'm13',
    retailerId: 'store-demo',
    retailerName: 'DawaDash Demo Pharmacy',
    distanceKm: 0.8,
    brand: 'Bros Diagnostic',
    pack: '1 Unit',
    name: 'Fingertip Pulse Oximeter',
    salt: 'Pulse oximetry device',
    strength: 'SpO2 and pulse rate',
    dosageForm: 'Electronic device',
    category: 'device',
    type: 'Device',
    prescriptionRequired: false,
    stockQuantity: 21,
    inStock: true,
    isOutOfStock: false,
    mrpPaise: 79900,
    sellingPricePaise: 49900,
    finalUnitPricePaise: 49900,
    gstRatePercent: 18,
    unit: '₹499 / device',
    icon: 'heart-pulse',
    isDevice: true,
    batchNumber: 'DEV-OX-03',
    expiryDate: '2029-08-31',
  },
];

export const LAB_TESTS = [
  {
    id: 'lab-cbc',
    name: 'Complete Blood Count (CBC)',
    shortName: 'CBC',
    category: 'Blood test',
    sample: 'Blood',
    price: 299,
    mrp: 449,
    reportTime: '6 hours',
    duration: '10 min',
    homeCollection: true,
    tests: ['Hemoglobin', 'WBC', 'RBC', 'Platelets'],
  },
  {
    id: 'lab-glucose',
    name: 'Blood Glucose (Fasting)',
    shortName: 'Glucose',
    category: 'Blood test',
    sample: 'Blood',
    price: 149,
    mrp: 249,
    reportTime: '2 hours',
    duration: '5 min',
    homeCollection: true,
    tests: ['Fasting plasma glucose'],
  },
  {
    id: 'lab-lipid',
    name: 'Lipid Profile',
    shortName: 'Lipid',
    category: 'Blood test',
    sample: 'Blood',
    price: 499,
    mrp: 799,
    reportTime: '8 hours',
    duration: '10 min',
    homeCollection: true,
    tests: ['Total cholesterol', 'LDL', 'HDL', 'Triglycerides'],
  },
  {
    id: 'lab-thyroid',
    name: 'Thyroid Profile (TSH)',
    shortName: 'Thyroid',
    category: 'Blood test',
    sample: 'Blood',
    price: 699,
    mrp: 999,
    reportTime: '24 hours',
    duration: '10 min',
    homeCollection: true,
    tests: ['TSH'],
  },
  {
    id: 'lab-vitamin-d',
    name: 'Vitamin D',
    shortName: 'Vitamin D',
    category: 'Micro-nutrient',
    sample: 'Blood',
    price: 1299,
    mrp: 1799,
    reportTime: '24 hours',
    duration: '10 min',
    homeCollection: true,
    tests: ['25-OH Vitamin D'],
  },
];

export const CHECKUP_PACKAGES = [
  {
    id: 'pkg-basic',
    name: 'Basic Health Checkup',
    shortName: 'Basic',
    price: 999,
    mrp: 1499,
    reportTime: '24 hours',
    duration: '30 min',
    homeCollection: true,
    tests: ['lab-cbc', 'lab-glucose', 'lab-lipid'],
  },
  {
    id: 'pkg-diabetes',
    name: 'Diabetes Care Plan',
    shortName: 'Diabetes',
    price: 799,
    mrp: 1199,
    reportTime: '12 hours',
    duration: '20 min',
    homeCollection: true,
    tests: ['lab-glucose', 'lab-thyroid'],
  },
  {
    id: 'pkg-heart',
    name: 'Heart Health Checkup',
    shortName: 'Heart',
    price: 1499,
    mrp: 2199,
    reportTime: '24 hours',
    duration: '30 min',
    homeCollection: true,
    tests: ['lab-lipid', 'lab-thyroid', 'lab-vitamin-d'],
  },
  {
    id: 'pkg-wellness',
    name: 'Women’s Wellness Checkup',
    shortName: 'Wellness',
    price: 1299,
    mrp: 1899,
    reportTime: '24 hours',
    duration: '30 min',
    homeCollection: true,
    tests: ['lab-cbc', 'lab-lipid', 'lab-vitamin-d'],
  },
];

const demoReport = {
  reportId: 'rpt-demo-cbc',
  patientName: 'Demo Patient',
  labName: 'DawaDash Demo Diagnostics',
  collectedAt: new Date(Date.now() - 86400000).toISOString(),
  tests: [
    { name: 'Hemoglobin', result: '13.2', unit: 'g/dL', range: '12.0 - 15.5', flag: 'Normal' },
    { name: 'WBC', result: '7400', unit: '/µL', range: '4,000 - 11,000', flag: 'Normal' },
    { name: 'RBC', result: '4.8', unit: 'million/µL', range: '4.5 - 5.5', flag: 'Normal' },
    { name: 'Platelets', result: '2.4', unit: 'lakhs/µL', range: '1.5 - 4.5', flag: 'Normal' },
  ],
  summary: 'All measured parameters are within the reference range for this demo report.',
  disclaimer: 'Demo report with synthetic results. Not for medical decisions.',
};

const demoOrder = {
  id: 'order-demo-1',
  orderNumber: 'DD-DEMO-1001',
  kind: 'medicine',
  retailerId: 'store-demo',
  retailer: DEMO_RETAILER,
  storeId: 'store-demo',
  fulfillmentMode: 'store_delivery',
  paymentMode: 'cash_on_delivery',
  paymentStatus: 'COLLECTED',
  status: 'DELIVERED',
  prescriptionRequired: false,
  totalPaise: 172300,
  createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
  deliveryAddress: DEMO_ADDRESS,
  items: [
    {
      id: 'line-demo-1',
      itemId: 'm2',
      medicineId: 'm2',
      medicineName: 'Glycomet 500 SR',
      name: 'Glycomet 500 SR',
      quantity: 3,
      packSize: 'Strip of 20 Tabs',
      batchNumber: 'CHRON-2201',
      expiryDate: '2028-03-31',
      lineTotalPaise: 12840,
    },
    {
      id: 'line-demo-2',
      itemId: 'm4',
      medicineId: 'm4',
      medicineName: 'Shelcal 500 Tablet',
      name: 'Shelcal 500 Tablet',
      quantity: 2,
      packSize: 'Strip of 15 Tabs',
      batchNumber: 'CAL-4401',
      expiryDate: '2029-01-31',
      lineTotalPaise: 21700,
    },
  ],
  substitutions: [],
  complaints: [],
};

const demoBooking = {
  id: 'lab-demo-1',
  testId: 'lab-cbc',
  packageId: null,
  testName: 'Complete Blood Count (CBC)',
  packageName: null,
  collectionMode: 'home',
  amountPaise: 29900,
  status: 'report_ready',
  reportReady: true,
  createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
  sampleCollectedAt: new Date(Date.now() - 2 * 86400000 + 3600000).toISOString(),
  customer: { fullName: 'Demo Patient', phone: '9000000000' },
  report: demoReport,
};

const demoQuestion = {
  id: 'q-demo-1',
  itemName: 'Glycomet 500 SR',
  questionText: 'Can I take this with food?',
  replyText: 'Follow your prescription and consult the pharmacist for personalized guidance.',
  status: 'ANSWERED',
  createdAt: new Date(Date.now() - 86400000).toISOString(),
  replyAt: new Date(Date.now() - 82800000).toISOString(),
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function defaultDemoState() {
  return {
    bookings: [clone(demoBooking)],
    orders: [clone(demoOrder)],
    pharmacistQuestions: [clone(demoQuestion)],
    subscriptions: [],
    refillReminders: [],
    addresses: [clone(DEMO_ADDRESS)],
  };
}

export function readDemoState() {
  try {
    if (typeof globalThis === 'undefined' || !globalThis.localStorage) return defaultDemoState();
    const raw = globalThis.localStorage.getItem(DEMO_STATE_KEY);
    if (!raw) {
      const seeded = defaultDemoState();
      globalThis.localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.bookings) || !Array.isArray(parsed.orders)) return defaultDemoState();
    return {
      ...defaultDemoState(),
      ...parsed,
      bookings: parsed.bookings || [],
      orders: parsed.orders || [],
      pharmacistQuestions: parsed.pharmacistQuestions || [],
      subscriptions: parsed.subscriptions || [],
      refillReminders: parsed.refillReminders || [],
      addresses: parsed.addresses || [],
    };
  } catch {
    return defaultDemoState();
  }
}

export function writeDemoState(next) {
  try {
    globalThis.localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures; the in-memory demo still works for the session.
  }
}

export function updateDemoState(mutator) {
  const next = clone(readDemoState());
  mutator(next);
  writeDemoState(next);
  return next;
}

export function uid(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function addDays(date, days) {
  const value = new Date(date);
  value.setDate(value.getDate() + Number(days || 0));
  return value.toISOString();
}

export function daysUntil(value) {
  if (!value) return null;
  const ms = new Date(value).getTime() - Date.now();
  if (!Number.isFinite(ms)) return null;
  return Math.ceil(ms / 86400000);
}

export function demoModeEnabled() {
  if (typeof window === 'undefined') return false;
  try {
    if (new URLSearchParams(window.location.search).get('demo') === '1') return true;
    return globalThis.localStorage?.getItem(DEMO_MODE_KEY) === '1';
  } catch {
    return false;
  }
}
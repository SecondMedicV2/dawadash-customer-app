import {
  CHECKUP_PACKAGES,
  DEMO_ADDRESS,
  DEMO_RETAILER,
  DEMO_USER,
  LAB_TESTS,
  MEDICINES,
  addDays,
  uid,
  updateDemoState,
} from './localData';

const medicineById = new Map(MEDICINES.map((item) => [item.id, item]));
const testById = new Map(LAB_TESTS.map((item) => [item.id, item]));
const packageById = new Map(CHECKUP_PACKAGES.map((item) => [item.id, item]));

function quoteForItems(items, fulfillmentMode = 'store_delivery') {
  let mrpTotalPaise = 0;
  let discountPaise = 0;
  let subtotalPaise = 0;
  const lines = [];

  for (const item of items || []) {
    const med = medicineById.get(item.itemId || item.medicineId);
    if (!med) throw new Error('One or more items are no longer available.');
    const qty = Math.max(1, Number(item.quantity || 1));
    const lineTotal = med.finalUnitPricePaise * qty;
    mrpTotalPaise += med.mrpPaise * qty;
    discountPaise += Math.max(0, med.mrpPaise - med.finalUnitPricePaise) * qty;
    subtotalPaise += lineTotal;
    lines.push({
      id: `${med.id}-${lines.length}`,
      itemId: med.id,
      medicineId: med.id,
      medicineName: med.name,
      name: med.name,
      quantity: qty,
      packSize: med.pack,
      batchNumber: med.batchNumber,
      expiryDate: med.expiryDate,
      lineTotalPaise: lineTotal,
    });
  }

  const deliveryFeePaise = fulfillmentMode === 'store_delivery' && subtotalPaise < 10000 ? 2000 : 0;
  return {
    mrpTotalPaise,
    discountPaise,
    gstPaise: 0,
    deliveryFeePaise,
    subtotalPaise,
    totalPaise: subtotalPaise + deliveryFeePaise,
    items: lines,
    changes: [],
  };
}

function reportForTest(testId) {
  const test = testById.get(testId);
  if (!test) return null;
  return {
    reportId: `rpt-${testId}`,
    patientName: 'Demo Patient',
    labName: 'DawaDash Demo Diagnostics',
    collectedAt: new Date().toISOString(),
    tests: test.tests.map((name, index) => ({
      name,
      result: index % 2 === 0 ? 'Normal' : 'Within range',
      unit: index % 2 === 0 ? '' : '—',
      range: 'Reference range',
      flag: 'Normal',
    })),
    summary: 'Demo result generated from the selected test or package.',
    disclaimer: 'Demo report with synthetic results. Not for medical decisions.',
  };
}

function reportForBooking(booking) {
  if (booking.packageId) {
    const pkg = packageById.get(booking.packageId);
    if (!pkg) return null;
    return {
      reportId: `rpt-${pkg.id}`,
      patientName: 'Demo Patient',
      labName: 'DawaDash Demo Diagnostics',
      collectedAt: new Date().toISOString(),
      tests: pkg.tests.flatMap((testId) => reportForTest(testId)?.tests || []),
      summary: 'Demo package report with synthetic results.',
      disclaimer: 'Demo report with synthetic results. Not for medical decisions.',
    };
  }
  return reportForTest(booking.testId);
}

export const localCustomerApi = {
  async health() {
    return { paymentProviderConfigured: false, demo: true };
  },

  async getAreas() {
    return { areas: [{ id: 'area-demo', name: 'Indiranagar', city: 'Bengaluru', pincode: '560038', lat: 12.9716, lng: 77.6412 }] };
  },

  async getNearbyRetailers() {
    return { retailers: [DEMO_RETAILER] };
  },

  async getCatalogMedicines({ q } = {}) {
    const clean = String(q || '').trim().toLowerCase();
    return MEDICINES.filter((med) => {
      if (!clean) return true;
      return `${med.name} ${med.brand} ${med.salt} ${med.category} ${med.type}`.toLowerCase().includes(clean);
    });
  },

  async listAddresses() {
    return { addresses: updateDemoState((draft) => undefined).addresses };
  },

  async createAddress(payload) {
    const address = {
      ...DEMO_ADDRESS,
      ...payload,
      id: uid('addr'),
      isDefault: Boolean(payload?.isDefault),
    };
    updateDemoState((draft) => {
      draft.addresses = [address, ...draft.addresses.filter((item) => item.id !== address.id)];
      if (address.isDefault) draft.addresses.forEach((item) => { item.isDefault = item.id === address.id; });
    });
    return { address };
  },

  async updateAddress(id, payload) {
    let updated = null;
    updateDemoState((draft) => {
      updated = draft.addresses.map((item) => (item.id === id ? { ...item, ...payload } : item));
      if (payload?.isDefault) updated.forEach((item) => { item.isDefault = item.id === id; });
    });
    return { address: updated };
  },

  async deleteAddress(id) {
    updateDemoState((draft) => {
      draft.addresses = draft.addresses.filter((item) => item.id !== id);
      if (draft.addresses[0]) draft.addresses[0].isDefault = true;
    });
    return {};
  },

  async listOrders() {
    return { orders: updateDemoState((draft) => undefined).orders };
  },

  async quoteOrder({ fulfillmentMode, items }) {
    return quoteForItems(items, fulfillmentMode);
  },

  async createOrder(payload = {}, idempotencyKey) {
    const quote = quoteForItems(payload.items, payload.fulfillmentMode || 'store_delivery');
    const order = {
      id: `order-${uid('local').slice(6)}`,
      orderNumber: `DD-${Date.now().toString().slice(-6)}`,
      kind: 'medicine',
      retailerId: payload.retailerId || DEMO_RETAILER.id,
      retailer: DEMO_RETAILER,
      storeId: payload.retailerId || DEMO_RETAILER.id,
      fulfillmentMode: payload.fulfillmentMode || 'store_delivery',
      paymentMode: payload.paymentMode || 'cash_on_delivery',
      paymentStatus: payload.paymentMode === 'cash_on_delivery' ? 'PENDING' : 'PAID',
      status: 'accepted',
      prescriptionRequired: Boolean(payload.prescriptionId) || (payload.items || []).some((item) => medicineById.get(item.itemId || item.medicineId)?.prescriptionRequired),
      prescriptionId: payload.prescriptionId || null,
      totalPaise: quote.totalPaise,
      createdAt: new Date().toISOString(),
      deliveryAddress: payload.deliveryAddress || updateDemoState((draft) => undefined).addresses[0] || DEMO_ADDRESS,
      addressId: payload.addressId || null,
      items: quote.items,
      substitutions: [],
      complaints: [],
      idempotencyKey: idempotencyKey || null,
    };
    updateDemoState((draft) => {
      draft.orders = [order, ...draft.orders];
    });
    return { order };
  },

  async cancelOrder(orderId) {
    let order = null;
    updateDemoState((draft) => {
      order = draft.orders.find((item) => item.id === orderId);
      if (order) order.status = 'cancelled';
    });
    return { order };
  },

  async getOrderTracking(orderId) {
    const order = updateDemoState((draft) => draft.orders.find((item) => item.id === orderId));
    if (!order) throw new Error('Order not found.');
    return {
      orderId,
      status: order.status,
      updatedAt: order.createdAt,
      timeline: [
        { status: 'order_placed', label: 'Order placed', at: order.createdAt },
        { status: order.status, label: 'Current status', at: new Date().toISOString() },
      ],
      rider: null,
    };
  },

  async submitOrderReview(orderId, payload) {
    let order = null;
    updateDemoState((draft) => {
      order = draft.orders.find((item) => item.id === orderId);
      if (order) order.review = { rating: Number(payload?.rating || 5), comment: payload?.comment || '' };
    });
    return { order };
  },

  async submitOrderComplaint(orderId, payload) {
    let order = null;
    updateDemoState((draft) => {
      order = draft.orders.find((item) => item.id === orderId);
      if (order) {
        order.complaints = [...(order.complaints || []), { id: uid('cmp'), category: payload?.category || 'DELAY', description: payload?.description || '', status: 'OPEN' }];
      }
    });
    return { order };
  },

  async respondSubstitution() {
    return {};
  },

  async listPharmacistQuestions() {
    return { questions: updateDemoState((draft) => undefined).pharmacistQuestions };
  },

  async askPharmacist(payload = {}) {
    const question = {
      id: uid('q'),
      itemName: payload.itemName || 'General question',
      questionText: payload.questionText || '',
      replyText: 'Thank you for reaching out. Your question has been reviewed by the pharmacist on duty. Please follow your prescription and contact the pharmacy for personalized guidance.',
      status: 'ANSWERED',
      createdAt: new Date().toISOString(),
      replyAt: new Date().toISOString(),
    };
    updateDemoState((draft) => {
      draft.pharmacistQuestions = [question, ...draft.pharmacistQuestions];
    });
    return { question };
  },

  async listRefillReminders() {
    return { reminders: updateDemoState((draft) => undefined).refillReminders };
  },

  async saveRefillReminder(payload) {
    const itemId = payload.itemId || payload.medicineId;
    if (!itemId) throw new Error('Item ID is required.');
    const reminder = {
      id: uid('rem'),
      itemId,
      itemName: payload.itemName || medicineById.get(itemId)?.name || itemId,
      storeId: payload.storeId || DEMO_RETAILER.id,
      intervalDays: Number(payload.intervalDays || 30),
      active: payload.active !== false,
      createdAt: new Date().toISOString(),
    };
    updateDemoState((draft) => {
      draft.refillReminders = [reminder, ...draft.refillReminders.filter((item) => item.itemId !== itemId)];
    });
    return { reminder };
  },

  async deleteRefillReminder(reminderId) {
    updateDemoState((draft) => {
      draft.refillReminders = draft.refillReminders.filter((item) => item.id !== reminderId);
    });
    return {};
  },

  async listSubscriptions() {
    return { subscriptions: updateDemoState((draft) => undefined).subscriptions };
  },

  async createSubscription(payload = {}) {
    const med = medicineById.get(payload.medicineId || payload.itemId);
    if (!med) throw new Error('Choose a medicine for your subscription.');
    const intervalDays = Math.max(7, Number(payload.intervalDays || 30));
    const subscription = {
      id: uid('sub'),
      medicineId: med.id,
      itemId: med.id,
      medicineName: med.name,
      pack: med.pack,
      salt: med.salt,
      finalUnitPricePaise: med.finalUnitPricePaise,
      quantity: Math.max(1, Number(payload.quantity || 3)),
      intervalDays,
      paymentMode: payload.paymentMode || 'cash_on_delivery',
      status: 'active',
      autoRefill: true,
      startDate: new Date().toISOString(),
      nextRefillAt: addDays(new Date(), intervalDays),
      createdAt: new Date().toISOString(),
    };
    updateDemoState((draft) => {
      draft.subscriptions = [subscription, ...draft.subscriptions];
    });
    return { subscription };
  },

  async updateSubscription(id, patch = {}) {
    let updated = null;
    updateDemoState((draft) => {
      updated = draft.subscriptions.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        if (patch.intervalDays && next.status === 'active') next.nextRefillAt = addDays(new Date(), next.intervalDays);
        if (patch.status === 'cancelled') next.status = 'cancelled';
        return next;
      });
    });
    return { subscription: updated };
  },

  async cancelSubscription(id) {
    let updated = null;
    updateDemoState((draft) => {
      updated = draft.subscriptions.map((item) => (item.id === id ? { ...item, status: 'cancelled', cancelledAt: new Date().toISOString() } : item));
    });
    return { subscription: updated };
  },

  async listLabBookings() {
    return { bookings: updateDemoState((draft) => undefined).bookings };
  },

  async createLabBooking(payload = {}) {
    const pkg = payload.packageId ? packageById.get(payload.packageId) : null;
    const test = !pkg ? testById.get(payload.testId) : null;
    if (!pkg && !test) throw new Error('Choose a lab test or checkup package.');
    const amountPaise = (pkg ? pkg.price : test.price) * 100;
    const booking = {
      id: uid('lab'),
      testId: pkg ? null : test.id,
      packageId: pkg ? pkg.id : null,
      testName: pkg ? null : test.name,
      packageName: pkg ? pkg.name : null,
      collectionMode: payload.collectionMode || 'home',
      amountPaise,
      status: 'report_ready',
      reportReady: true,
      labName: 'DawaDash Demo Diagnostics',
      collectedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      sampleCollectedAt: new Date().toISOString(),
      customer: {
        fullName: payload.customer?.fullName || DEMO_USER.fullName,
        phone: payload.customer?.phone || DEMO_USER.rawPhone,
        addressLine: payload.customer?.addressLine || DEMO_ADDRESS.addressLine,
        pincode: payload.customer?.pincode || DEMO_ADDRESS.pincode,
      },
      preferredSlot: payload.preferredSlot || null,
      report: reportForBooking({ testId: test?.id, packageId: pkg?.id }),
    };
    updateDemoState((draft) => {
      draft.bookings = [booking, ...draft.bookings];
    });
    return { booking };
  },

  async uploadPrescription(input = {}) {
    return {
      id: uid('rx'),
      fileName: input.fileName || input.name || 'prescription.jpg',
      status: 'pending_pharmacist_review',
      createdAt: new Date().toISOString(),
    };
  },

  async updateMe() {
    return { user: DEMO_USER };
  },

  async listNotifications() {
    return { notifications: [] };
  },

  async markNotificationRead() {
    return {};
  },

  async initiateRazorpayOrder() {
    throw new Error('Online payment is not configured in demo mode.');
  },

  async verifyRazorpayPayment() {
    throw new Error('Online payment is not configured in demo mode.');
  },
};

export { DEMO_ADDRESS, DEMO_RETAILER, DEMO_USER, reportForTest };
// Central customer services layer wired to DawaDash Cloudflare Worker + Supabase Postgres / Realtime.
// Zero Firebase Auth or Firestore dependencies.

import { createProductionCustomerAdapter } from './productionCustomerAdapter.js';

export const PRODUCTION_BACKEND_REQUIRED_MESSAGE =
  'This action requires a live connection to DawaDash services.';

export function createCustomerServices(adapter = {}) {
  const missing = (capability) => async () => {
    throw new Error(`${capability} is not available yet. ${PRODUCTION_BACKEND_REQUIRED_MESSAGE}`);
  };

  return {
    isDemo: false,
    isSupabase: true,
    adapterName: adapter.name || 'supabase-postgres-worker',
    uploadPrescription: adapter.uploadPrescription || adapter.attachPrescription || missing('Prescription upload'),
    attachPrescription: adapter.attachPrescription || adapter.uploadPrescription || missing('Prescription attachment'),
    createOrder: adapter.createOrder || missing('Medicine ordering'),
    createLabBooking: adapter.createLabBooking || missing('Lab booking'),
    subscribeOrderStatus: adapter.subscribeOrderStatus || (() => undefined),
    attributeInstall: adapter.attributeInstall || missing('Attribution tracking'),
    recordWalkInInvite: adapter.recordWalkInInvite || missing('Walk-in referral tracking'),
    trackEvent: adapter.trackEvent || missing('Retention analytics'),
  };
}

export const localDemoAdapter = {
  name: 'local-pending-stub',
  async uploadPrescription(input) {
    return {
      id: `rx-local-${Date.now()}`,
      fileName: input?.name || input?.fileName || 'prescription.jpg',
      status: 'pending_secure_upload_setup',
      createdAt: new Date().toISOString(),
    };
  },
  async createOrder(input = {}) {
    return {
      id: `order-${Date.now()}`,
      kind: input.kind || 'medicine',
      prescriptionId: input.prescriptionId || null,
      items: input.items || [],
      status: 'pending_provider_confirmation',
      createdAt: new Date().toISOString(),
    };
  },
  async createLabBooking(input = {}) {
    return {
      id: `lab-${Date.now()}`,
      testId: input.testId || 'lab-test',
      status: 'pending_lab_partner_confirmation',
      createdAt: new Date().toISOString(),
    };
  },
};

export const customerServices = createCustomerServices(localDemoAdapter);

export const retailerAcquisition = {
  async attributeInstall() {
    throw new Error('Retailer install attribution is not configured.');
  },
  async recordWalkInInvite() {
    throw new Error('Walk-in invite tracking is not configured.');
  },
};

export const retentionAnalytics = {
  async track() {
    throw new Error('Retention analytics is not configured.');
  },
};

export { createProductionCustomerAdapter };

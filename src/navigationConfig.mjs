import { brandConfigSource } from './branding/brandConfig.cjs';

const BRAND = brandConfigSource.load();

export const linking = {
  prefixes: ['https://dawadash.secondmedic.com', `https://${BRAND.brand.id}-customer.web.app`, 'http://localhost:5056', 'http://localhost:3333', `${BRAND.brand.id}://`],
  config: {
    screens: {
      Main: {
        screens: {
          Medicines: '',
          'Lab Tests': 'labs',
          Cart: 'cart',
          Orders: 'orders',
          Profile: 'profile',
        },
      },
      Scanner: 'scanner',
      OrderDetails: 'orders/:orderId',
      Refills: 'refills',
      Labs: 'lab-booking',
      Login: 'login',
      Otp: 'otp',
    },
  },
};

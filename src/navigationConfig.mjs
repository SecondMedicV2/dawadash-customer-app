import { brandConfigSource } from './branding/brandConfig.cjs';

const BRAND = brandConfigSource.load();

export const linking = {
  prefixes: ['https://dawadash.secondmedic.com', `https://${BRAND.brand.id}-customer.web.app`, 'http://localhost:5056', 'http://localhost:3333', `${BRAND.brand.id}://`],
  config: {
    initialRouteName: 'Main', // so a refreshed or linked page still has a way back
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
      // The order goes in the query (/order?orderId=…): the live server only knows fixed page addresses (ec2.yml).
      OrderDetails: 'order',
      Refills: 'refills',
      Labs: 'lab-booking',
      Login: 'login',
      Otp: 'otp',
    },
  },
};

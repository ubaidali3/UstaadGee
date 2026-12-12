// Sends one real test mail so you can check Gmail settings without registering:
//   npm run email:test -- someone@gmail.com
import 'dotenv/config';
import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import { sendOtpEmail, verifyEmailSetup } from '../src/services/emailOtp.js';

const to = process.argv[2];
if (!to) {
  console.log('Usage: npm run email:test -- someone@gmail.com');
  process.exit(1);
}
console.log(await verifyEmailSetup());
try {
  await sendOtpEmail(to, '123456');
  console.log(`Done. Now look in the inbox, Spam and Promotions of ${to} for "123456 is your UstaadBid verification code".`);
} catch (e) {
  console.error('FAILED:', e.code || '', e.responseCode || '', e.message);
  process.exit(1);
}

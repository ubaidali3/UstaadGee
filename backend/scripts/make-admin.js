// Usage: npm run make-admin -- someone@example.com
// The person must already have registered (and verified their email) through the normal sign-up flow.
import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../src/models/index.js';
const email = (process.argv[2] || '').trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run make-admin -- email@example.com');
  process.exit(1);
}
await mongoose.connect(process.env.MONGO_URI);
const u = await User.findOneAndUpdate(
  { email },
  { $set: { role: 'admin', verification: 'approved' } },
  { new: true }
);
console.log(
  u
    ? `${u.email} is now an admin. Sign out and sign in again.`
    : `No user found with email ${email}. Register first, then run this again.`
);
await mongoose.disconnect();

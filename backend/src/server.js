import 'dotenv/config';
import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { checkSecrets } from './services/security.js';
import { runMigrations } from './services/migrate.js';
import { verifyEmailSetup } from './services/emailOtp.js';
for (const key of ['MONGO_URI', 'JWT_SECRET', 'FRONTEND_URL'])
  if (!process.env[key]) throw new Error(`Missing ${key}`);
checkSecrets();
const app = createApp();
process.on('unhandledRejection', (e) => console.error('Unhandled rejection:', e?.message || e));
await mongoose.connect(process.env.MONGO_URI);
await runMigrations().catch((e) => console.error('Migration failed:', e.message));
const port = process.env.PORT || 4000;
const server = app.listen(port, () => {
  console.log(`UstaadBid API ready on port ${port}`);
   verifyEmailSetup().then((msg) => {
    if (msg.includes('NOT working')) console.error(msg);
  });
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE')
    console.error(`Port ${port} is already used by another program (probably an older backend still running). Close it (Ctrl+C in its terminal), or run: netstat -ano | findstr :${port}  then  taskkill /PID <number> /F`);
  else console.error(e);
  process.exit(1);
});

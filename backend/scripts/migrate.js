// Runs the (idempotent) data migration manually: node scripts/migrate.js
// It also runs automatically when the server starts. Nothing is deleted.
import 'dotenv/config';
import mongoose from 'mongoose';
import { runMigrations } from '../src/services/migrate.js';
await mongoose.connect(process.env.MONGO_URI);
console.log(await runMigrations());
await mongoose.disconnect();

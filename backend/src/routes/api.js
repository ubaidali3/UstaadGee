// All API routes, grouped by feature. Each file below owns one area of the app.
// Order matters only inside a file (e.g. /requests/mine is declared before /requests/:id).
import { Router } from 'express';
import { asyncSafe } from '../middleware/asyncSafe.js';
import auth from './auth.js';
import profile from './profile.js';
import uploads from './uploads.js';
import technicians from './technicians.js';
import requests from './requests.js';
import bids from './bids.js';
import bookings from './bookings.js';
import messages from './messages.js';
import payments from './payments.js';
import warranties from './warranties.js';
import reviews from './reviews.js';
import notifications from './notifications.js';
import disputes from './disputes.js';
import admin from './admin.js';
import legal from './legal.js';
import skills from './skills.js';

const r = Router();

for (const feature of [
  auth,
  technicians,
  requests,
  bids,
  bookings,
  profile,
  uploads,
  messages,
  payments,
  warranties,
  reviews,
  notifications,
  disputes,
  admin,
  legal,
  skills,
]) {
  r.use(feature);
}

export default asyncSafe(r);

// Small helpers shared by the route files.
import mongoose from 'mongoose';
import { z } from 'zod';
import { Notification } from '../models/index.js';

// Parse and validate req.body with a zod schema (throws a ZodError when invalid).
export const validate = (schema, req) => schema.parse(req.body);

// True when the string looks like a MongoDB ObjectId.
export const isValidId = (id) => mongoose.isValidObjectId(id);

// Send a 400 with the validation issues for zod errors, otherwise a generic 500.
export const sendError = (res, e) =>
  res
    .status(e instanceof z.ZodError ? 400 : 500)
    .json({ error: e instanceof z.ZodError ? e.issues : 'Unexpected server error' });

// Create an in-app notification; a failure here must never break the request.
export const notify = (user, text) => Notification.create({ user, text }).catch(() => {});

// True when the user is the customer or the technician of the booking.
export const isParticipant = (booking, user) =>
  booking &&
  (String(booking.customer) === String(user.id) || String(booking.technician) === String(user.id));

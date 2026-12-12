import mongoose from 'mongoose';
import { CATEGORY_SLUGS } from '../config/categories.js';

const { Schema, model } = mongoose;
const options = { timestamps: true };

export const User = model(
  'User',
  new Schema(
    {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      passwordHash: { type: String, required: true, select: false },
      role: { type: String, enum: ['customer', 'technician', 'admin'], default: 'customer' },
      city: String,
      area: String,
      skills: [String],
      // Structured address. Legacy `city`/`area` are kept and mirrored from address.city/area so old data and search keep working.
      address: {
        country: String,
        province: String,
        city: String,
        area: String,
        street: String,
        houseNumber: String,
        landmark: String,
        postalCode: String,
      },
      // Technician specialization: one fixed slug. Only 'approved' skills can see/bid/accept jobs. Legacy technicians start as 'needs_selection'.
      primarySkill: { type: String, enum: [...CATEGORY_SLUGS, null], default: null },
      skillStatus: { type: String, enum: ['approved', 'needs_selection'] },
      subtypes: { type: [String], default: [] },
      avatarUrl: String,
      portfolioImages: [String],
      twoFactorEnabled: { type: Boolean, default: false },
      twoFactorSecret: { type: String, select: false },
      twoFactorPending: { type: String, select: false },
      twoFactorRecoveryHashes: { type: [String], select: false },
      verification: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
      suspended: { type: Boolean, default: false },
    },
    options
  )
);

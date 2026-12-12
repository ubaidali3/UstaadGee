import mongoose from 'mongoose';
import { DISPUTE_TYPES } from '../config/legal.js';

const { Schema, model } = mongoose;
const options = { timestamps: true };

// Disputes double as complaint / property-damage / incident reports. Old disputes (no `type`) are read as 'other'.
export const Dispute = model(
  'Dispute',
  new Schema(
    {
      booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
      claim: { type: Schema.Types.ObjectId, ref: 'WarrantyClaim' },
      createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      type: { type: String, enum: DISPUTE_TYPES, default: 'other' },
      reason: { type: String, required: true },
      evidence: { type: [String], default: [] },
      status: {
        type: String,
        enum: ['open', 'under_review', 'resolved', 'dismissed'],
        default: 'open',
      },
      resolution: String,
      resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      resolvedAt: Date,
      // Internal admin notes. Never returned to customers or technicians.
      investigationNotes: {
        type: [
          new Schema(
            {
              admin: { type: Schema.Types.ObjectId, ref: 'User', required: true },
              note: { type: String, required: true, maxlength: 2000 },
              at: { type: Date, default: Date.now },
            },
            { _id: true }
          ),
        ],
        default: [],
      },
    },
    options
  )
);

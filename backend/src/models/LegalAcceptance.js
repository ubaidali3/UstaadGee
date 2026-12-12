import mongoose from 'mongoose';
import { LEGAL_DOC_TYPES } from '../config/legal.js';

const { Schema, model } = mongoose;

// Append-only record of which legal document version a user accepted and when.
// Rows are never updated or deleted: a new version creates a new row, so the full history is preserved.
const legalAcceptanceSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
      immutable: true,
    },
    role: {
      type: String,
      enum: ['customer', 'technician', 'admin'],
      required: true,
      immutable: true,
    },
    documentType: { type: String, enum: LEGAL_DOC_TYPES, required: true, immutable: true },
    version: { type: String, required: true, immutable: true },
    acceptedAt: { type: Date, required: true, immutable: true },
    source: {
      type: String,
      enum: ['registration', 'reacceptance'],
      required: true,
      immutable: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

legalAcceptanceSchema.index({ user: 1, documentType: 1, version: 1 }, { unique: true });

for (const op of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'findOneAndReplace',
  'replaceOne',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
])
  legalAcceptanceSchema.pre(op, function () {
    throw new Error('Legal acceptance records are append-only');
  });

legalAcceptanceSchema.pre('deleteOne', { document: true, query: false }, function () {
  throw new Error('Legal acceptance records are append-only');
});

export const LegalAcceptance = model('LegalAcceptance', legalAcceptanceSchema);

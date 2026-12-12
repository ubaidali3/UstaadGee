import mongoose from 'mongoose';
import { CATEGORY_SLUGS } from '../config/categories.js';

const { Schema, model } = mongoose;
const options = { timestamps: true };

// Technician asks to change (or, for legacy accounts, first choose) their specialization. Only an admin can approve.
const skillChangeSchema = new Schema(
  {
    technician: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    fromSkill: { type: String, default: null },
    toSkill: { type: String, enum: CATEGORY_SLUGS, required: true },
    reason: { type: String, maxlength: 500, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
    adminNote: { type: String, maxlength: 500 },
  },
  options
);

skillChangeSchema.index(
  { technician: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);

export const SkillChangeRequest = model('SkillChangeRequest', skillChangeSchema);

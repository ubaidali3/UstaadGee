import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const options = { timestamps: true };

// Log of blocked category/skill violations so admins can review suspicious activity.
export const SecurityEvent = model(
  'SecurityEvent',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
      type: {
        type: String,
        enum: ['category_mismatch', 'skill_not_approved', 'category_param_override'],
        required: true,
      },
      route: String,
      targetId: String,
      requestedCategory: String,
      technicianSkill: String,
    },
    options
  )
);

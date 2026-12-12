import mongoose from 'mongoose';

const { Schema, model } = mongoose;

// Remembers which captcha ids were already tried, so one captcha can never be reused (replay / brute force).
// Records delete themselves shortly after the captcha would have expired anyway.
export const CaptchaUse = model(
  'CaptchaUse',
  new Schema({
    captchaId: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  })
);

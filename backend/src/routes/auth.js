// Sign-up, sign-in (email one-time code), sign-out and "who am I".
import { Router } from 'express';
import { categoryLabel, isCategory } from '../config/categories.js';
import { auth } from '../middleware/auth.js';
import { User } from '../models/index.js';
import { addressSchema } from '../services/address.js';
import { acceptedDocumentsSchema, assertAcceptance, recordAcceptances } from '../services/legal.js';
import { publicUser as safeUser } from '../utils.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import {
  issueEmailChallenge,
  verifyEmailChallenge,
  resendEmailChallenge,
} from '../services/emailOtp.js';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { validate } from './helpers.js';
import { createCaptcha, captchaEnabled, requireCaptcha } from '../services/captcha.js';

const r = Router();

const sessionCookie = (res, user) => {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.cookie('access_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 28800000,
  });
};

// Bot protection: the picture is fetched here, and the answer must be sent back with login / register.
r.get('/auth/captcha', (_req, res) => {
  if (!captchaEnabled()) return res.json({ enabled: false });
  const { token, svg, expiresInSeconds } = createCaptcha();
  res.set('Cache-Control', 'no-store');
  res.json({ enabled: true, token, image: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, expiresInSeconds });
});

r.post('/auth/register', requireCaptcha, async (req, res) => {
  try {
    const d = validate(
      z.object({
        name: z.string().min(2).max(80),
        email: z.string().email(),
        password: z.string().min(12).max(128),
        role: z.enum(['customer', 'technician']),
        acceptedDocuments: acceptedDocumentsSchema.optional(),
        address: addressSchema,
        primarySkill: z.unknown().optional(),
      }),
      req
    );
    const bad = (m) => Object.assign(new Error(m), { status: 400, publicMessage: m });
    if (d.role === 'technician') {
      if (Array.isArray(d.primarySkill)) throw bad('Select exactly one professional skill');
      if (!isCategory(d.primarySkill)) throw bad('Select your professional skill from the list');
    } else if (d.primarySkill !== undefined)
      throw bad('Only technicians select a professional skill');
    const email = d.email.trim().toLowerCase();
    // Legal acceptance is enforced here, not just in the UI: no valid acceptance, no registration.
    const documents = assertAcceptance(d.role, d.acceptedDocuments);
    if (await User.exists({ email }))
      return res.status(409).json({ error: 'Email already registered' });
    const pending = {
      name: d.name,
      email,
      passwordHash: await bcrypt.hash(d.password, 12),
      role: d.role,
      address: d.address,
      city: d.address.city,
      area: d.address.area,
      // A skill chosen at registration is the technician's primary skill; they still need admin verification before they can bid.
      ...(d.role === 'technician'
        ? {
            primarySkill: d.primarySkill,
            skillStatus: 'approved',
            subtypes: [],
            skills: [categoryLabel(d.primarySkill)],
          }
        : {}),
      legal: { documents, acceptedAt: new Date() },
    };
    const challengeToken = await issueEmailChallenge({ email, purpose: 'register', pending });
    res.status(202).json({
      requiresTwoFactor: true,
      challengeToken,
      message: 'Verification code sent to your email',
    });
  } catch (e) {
    res.status(e.status || (e instanceof z.ZodError ? 400 : 503)).json({
      error:
        e instanceof z.ZodError ? e.issues : e.publicMessage || 'Could not send verification email',
      ...(e.code && typeof e.code === 'string' ? { code: e.code } : {}),
    });
  }
});

r.post('/auth/login', requireCaptcha, async (req, res) => {
  try {
    const d = validate(z.object({ email: z.string().email(), password: z.string() }), req);
    const email = d.email.trim().toLowerCase();
    const u = await User.findOne({ email }).select('+passwordHash');
    if (!u || u.suspended || !(await bcrypt.compare(d.password, u.passwordHash)))
      return res.status(401).json({ error: 'Invalid credentials' });
    const challengeToken = await issueEmailChallenge({ email, purpose: 'login', userId: u.id });
    res.json({
      requiresTwoFactor: true,
      challengeToken,
      message: 'Verification code sent to your email',
    });
  } catch (e) {
    res.status(e.status || (e instanceof z.ZodError ? 400 : 503)).json({
      error:
        e instanceof z.ZodError ? e.issues : e.publicMessage || 'Could not send verification email',
    });
  }
});

r.post('/auth/2fa/verify', async (req, res) => {
  try {
    const { challengeToken, code } = validate(
      z.object({ challengeToken: z.string().min(20), code: z.string().regex(/^\d{6}$/) }),
      req
    );
    const result = await verifyEmailChallenge(challengeToken, code);
    let u;
    if (result.purpose === 'register') {
      if (await User.exists({ email: result.email }))
        return res.status(409).json({ error: 'Email already registered' });
      const { legal: legalPending, ...userData } = result.pending || {};
      // Registrations started before the legal system existed carry no acceptance; they must start again.
      if (!legalPending?.documents?.length)
        return res.status(400).json({
          error:
            'Our terms have changed. Please start registration again and accept the agreements.',
          code: 'LEGAL_ACCEPTANCE_REQUIRED',
        });
      try {
        u = await User.create(userData);
      } catch (e) {
        if (e.code === 11000) return res.status(409).json({ error: 'Email already registered' });
        throw e;
      }
      try {
        await recordAcceptances({
          userId: u._id,
          role: u.role,
          documents: legalPending.documents,
          acceptedAt: legalPending.acceptedAt || new Date(),
          source: 'registration',
        });
      } catch (e) {
        await User.deleteOne({ _id: u._id }).catch(() => {});
        console.error('Legal acceptance could not be stored:', e.message);
        return res
          .status(500)
          .json({ error: 'Could not complete registration. Please start again.' });
      }
    } else {
      u = await User.findById(result.userId);
      if (!u || u.suspended) return res.status(401).json({ error: 'Account unavailable' });
    }
    sessionCookie(res, u);
    res.json({ user: safeUser(u) });
  } catch (e) {
    res.status(e.status || 400).json({ error: e.publicMessage || 'Verification failed' });
  }
});

r.post('/auth/2fa/resend', async (req, res) => {
  try {
    const { challengeToken } = validate(z.object({ challengeToken: z.string().min(20) }), req);
    await resendEmailChallenge(challengeToken);
    res.json({ ok: true, message: 'A new code was sent' });
  } catch (e) {
    res.status(e.status || 400).json({ error: e.publicMessage || 'Could not resend code' });
  }
});

r.post('/auth/logout', (_req, res) => {
  res.clearCookie('access_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
  res.json({ ok: true });
});

r.get('/auth/me', auth, (req, res) => res.json({ user: safeUser(req.user) }));

export default asyncSafe(r);

// Edit your own profile (name, photo, address, technician services).
import { Router } from 'express';
import { CATEGORIES, categoryLabel, isSubtype } from '../config/categories.js';
import { auth } from '../middleware/auth.js';
import { User } from '../models/index.js';
import { addressSchema } from '../services/address.js';
import { publicUser as safeUser } from '../utils.js';
import { isOwnImageUrl } from '../services/security.js';
import { asyncSafe } from '../middleware/asyncSafe.js';

const r = Router();

const allowedImage = isOwnImageUrl;

const fail = (res, e) => res.status(400).json({ error: e.message || 'Invalid request' });

r.patch('/profile', auth, async (req, res) => {
  try {
    const { name, skills, avatarUrl, portfolioImages, address, subtypes } = req.body || {};
    // The specialization is controlled by admins only. It can never be changed through this endpoint.
    for (const k of ['primarySkill', 'skillStatus', 'role', 'verification', 'suspended'])
      if (req.body?.[k] !== undefined)
        return res.status(403).json({
          error:
            k === 'primarySkill' || k === 'skillStatus'
              ? 'Your specialization can only be changed by an admin. Use “Request a change” in your profile.'
              : 'Not allowed',
          code: 'FIELD_NOT_EDITABLE',
        });
    const update = {};
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.length > 80)
        throw Error('Invalid name');
      update.name = name.trim();
    }
    if (address !== undefined) {
      const a = addressSchema.safeParse(address);
      if (!a.success) return res.status(400).json({ error: a.error.issues });
      update.address = a.data;
      update.city = a.data.city;
      update.area = a.data.area; // keep legacy fields in sync
    } else
      for (const k of ['city', 'area'])
        if (req.body[k] !== undefined) {
          if (typeof req.body[k] !== 'string' || req.body[k].length > 100)
            throw Error('Invalid location');
          update[k] = req.body[k];
          update['address.' + k] = req.body[k];
        }
    if (skills !== undefined)
      throw Error(
        'Specializations are fixed categories. Request a change from your profile instead.'
      );
    if (subtypes !== undefined) {
      if (
        req.user.role !== 'technician' ||
        req.user.skillStatus !== 'approved' ||
        !Array.isArray(subtypes) ||
        subtypes.length > 12 ||
        subtypes.some((x) => !isSubtype(req.user.primarySkill, x))
      )
        throw Error('Invalid services');
      update.subtypes = [...new Set(subtypes)];
      update.skills = [
        categoryLabel(req.user.primarySkill),
        ...update.subtypes.map((x) => CATEGORIES[req.user.primarySkill].subtypes[x]),
      ];
    }
    if (avatarUrl !== undefined) {
      if (avatarUrl !== '' && !allowedImage(avatarUrl)) throw Error('Invalid avatar URL');
      update.avatarUrl = avatarUrl;
    }
    if (portfolioImages !== undefined) {
      if (
        req.user.role !== 'technician' ||
        !Array.isArray(portfolioImages) ||
        portfolioImages.length > 12 ||
        !portfolioImages.every(allowedImage)
      )
        throw Error('Invalid portfolio images');
      update.portfolioImages = portfolioImages;
    }
    const u = await User.findByIdAndUpdate(
      req.user.id,
      { $set: update },
      { new: true, runValidators: true }
    );
    res.json({ user: safeUser(u) });
  } catch (e) {
    fail(res, e);
  }
});

export default asyncSafe(r);

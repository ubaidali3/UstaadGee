import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { auth, roles } from '../middleware/auth.js';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { isValidId, sendError } from './helpers.js';
import {
  User,
  SkillChangeRequest,
  SecurityEvent,
  AdminAuditLog,
  Notification,
} from '../models/index.js';
import { CATEGORY_SLUGS, categoryLabel } from '../config/categories.js';

const r = Router();
const skillEnum = z.enum(CATEGORY_SLUGS, {
  errorMap: () => ({ message: 'Choose one of the six supported service categories' }),
});

/** The only code that changes a technician's specialization. Called by admin actions only. */
async function applySkill(techId, skill) {
  const before = await User.findOne({ _id: techId, role: 'technician' }).select(
    'primarySkill skillStatus'
  );
  if (!before) return null;
  const label = categoryLabel(skill);
  const switching =
    before.skillStatus === 'approved' && before.primarySkill && before.primarySkill !== skill;
  // Switching categories: drop the old category's searchable tags. First-time selection (legacy accounts): keep old tags.
  const update = {
    $set: {
      primarySkill: skill,
      skillStatus: 'approved',
      subtypes: [],
      ...(switching ? { skills: [label] } : {}),
    },
    ...(!switching ? { $addToSet: { skills: label } } : {}),
  };
  return User.findOneAndUpdate({ _id: techId, role: 'technician' }, update, { new: true }).select(
    'name primarySkill skillStatus'
  );
}

// ---------- Technician: ask for a change (or first selection for older accounts) ----------
r.post('/skill-change-requests', auth, roles('technician'), async (req, res) => {
  try {
    const d = z
      .object({ requestedSkill: skillEnum, reason: z.string().trim().max(500).default('') })
      .parse(req.body);
    if (req.user.skillStatus === 'approved' && req.user.primarySkill === d.requestedSkill)
      return res.status(400).json({ error: 'That is already your specialization' });
    if (await SkillChangeRequest.exists({ technician: req.user.id, status: 'pending' }))
      return res
        .status(409)
        .json({ error: 'You already have a change request waiting for admin review' });
    const item = await SkillChangeRequest.create({
      technician: req.user.id,
      fromSkill: req.user.primarySkill || null,
      toSkill: d.requestedSkill,
      reason: d.reason,
    });
    res.status(201).json({ item });
  } catch (e) {
    if (e.code === 11000)
      return res
        .status(409)
        .json({ error: 'You already have a change request waiting for admin review' });
    sendError(res, e);
  }
});
r.get('/skill-change-requests/mine', auth, roles('technician'), async (req, res) =>
  res.json({
    items: await SkillChangeRequest.find({ technician: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  })
);

// ---------- Admin ----------
r.get('/admin/skill-requests', auth, roles('admin'), async (req, res) => {
  const q = ['pending', 'approved', 'rejected'].includes(req.query.status)
    ? { status: req.query.status }
    : {};
  res.json({
    items: await SkillChangeRequest.find(q)
      .populate('technician', 'name email city area primarySkill skillStatus')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
  });
});
r.patch('/admin/skill-requests/:id', auth, roles('admin'), async (req, res) => {
  try {
    const d = z
      .object({
        decision: z.enum(['approved', 'rejected']),
        note: z.string().trim().max(500).default(''),
      })
      .parse(req.body);
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
    // Claim the pending request atomically so it can only be decided once.
    const item = await SkillChangeRequest.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      {
        $set: {
          status: d.decision,
          decidedBy: req.user.id,
          decidedAt: new Date(),
          adminNote: d.note,
        },
      },
      { new: true }
    );
    if (!item)
      return res.status(409).json({ error: 'This request was already decided or does not exist' });
    if (d.decision === 'approved') await applySkill(item.technician, item.toSkill);
    await AdminAuditLog.create({
      admin: req.user.id,
      action: `skill.${d.decision}`,
      target: String(item.technician),
      details: `${item.fromSkill || 'none'} -> ${item.toSkill}${d.note ? `: ${d.note}` : ''}`,
    });
    Notification.create({
      user: item.technician,
      text:
        d.decision === 'approved'
          ? `Your specialization is now ${categoryLabel(item.toSkill)}.`
          : `Your specialization change request was not approved.${d.note ? ` ${d.note}` : ''}`,
    }).catch(() => {});
    res.json({ item });
  } catch (e) {
    sendError(res, e);
  }
});
// Direct admin update (authorized admin action only). Any pending request from that technician is closed.
r.patch('/admin/technicians/:id/skill', auth, roles('admin'), async (req, res) => {
  try {
    const { primarySkill } = z.object({ primarySkill: skillEnum }).parse(req.body);
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
    const item = await applySkill(req.params.id, primarySkill);
    if (!item) return res.status(404).json({ error: 'Technician not found' });
    await SkillChangeRequest.updateMany(
      { technician: item.id, status: 'pending' },
      {
        $set: {
          status: 'rejected',
          decidedBy: req.user.id,
          decidedAt: new Date(),
          adminNote: 'Replaced by an admin update',
        },
      }
    );
    await AdminAuditLog.create({
      admin: req.user.id,
      action: 'skill.admin_set',
      target: item.id,
      details: primarySkill,
    });
    Notification.create({
      user: item.id,
      text: `An admin set your specialization to ${categoryLabel(primarySkill)}.`,
    }).catch(() => {});
    res.json({ item });
  } catch (e) {
    sendError(res, e);
  }
});
// Blocked category/skill attempts, for reviewing suspicious activity.
r.get('/admin/security-events', auth, roles('admin'), async (_req, res) => {
  const items = await SecurityEvent.find()
    .populate('user', 'name email role suspended')
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  const byUser = new Map();
  for (const e of items) {
    const k = String(e.user?._id || '');
    byUser.set(k, (byUser.get(k) || 0) + 1);
  }
  res.json({
    items: items.map((e) => ({ ...e, userEventCount: byUser.get(String(e.user?._id || '')) || 1 })),
  });
});
export default asyncSafe(r);

// Complaints, property-damage and incident reports.
import { Router } from 'express';
import { DISPUTE_TYPES, DISPUTE_TYPE_ROLES } from '../config/legal.js';
import { auth, roles } from '../middleware/auth.js';
import { AdminAuditLog, Booking, Dispute, WarrantyClaim } from '../models/index.js';
import { z } from 'zod';
import { isOwnImageUrl } from '../services/security.js';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { isValidId, sendError, notify, isParticipant } from './helpers.js';

const r = Router();

// Reports: property damage, poor workmanship, unauthorised charges, misconduct, safety incidents, warranty disputes.
// Evidence = photos uploaded through the existing /media/upload endpoint (Cloudinary URLs only).
const evidenceUrl = z
  .string()
  .max(500)
  .refine(isOwnImageUrl, 'Evidence must be uploaded through UstaadBid');

r.post('/disputes', auth, async (req, res) => {
  try {
    const d = z
      .object({
        booking: z.string(),
        claim: z.string().optional(),
        type: z.enum(DISPUTE_TYPES).default('other'),
        reason: z.string().min(10).max(2000),
        evidence: z.array(evidenceUrl).max(5).default([]),
      })
      .parse(req.body);
    const b = isValidId(d.booking) && (await Booking.findById(d.booking));
    if (!isParticipant(b, req.user)) return res.status(403).json({ error: 'Forbidden' });
    if (d.claim !== undefined) {
      if (!isValidId(d.claim)) return res.status(400).json({ error: 'Invalid claim' });
      if (!(await WarrantyClaim.exists({ _id: d.claim, booking: b.id })))
        return res.status(400).json({ error: 'Claim does not belong to this booking' });
    }
    const allowed = DISPUTE_TYPE_ROLES[d.type];
    if (allowed && !allowed.includes(req.user.role))
      return res
        .status(400)
        .json({ error: 'This report type is not available for your account type' });
    const item = await Dispute.create({ ...d, createdBy: req.user.id });
    res.status(201).json({
      item: item.toObject({
        transform: (_d, o) => {
          delete o.investigationNotes;
          return o;
        },
      }),
    });
  } catch (e) {
    sendError(res, e);
  }
});

// Internal investigation notes are admin-only and must never reach the people who filed the report.
r.get('/disputes/mine', auth, async (req, res) =>
  res.json({
    items: await Dispute.find({ createdBy: req.user.id })
      .select('-investigationNotes -resolvedBy')
      .populate('booking', 'category')
      .sort({ createdAt: -1 })
      .limit(50),
  })
);

r.get('/admin/disputes', auth, roles('admin'), async (req, res) =>
  res.json({
    items: await Dispute.find()
      .populate('createdBy', 'name role')
      .populate({
        path: 'booking',
        select: 'category status customer technician',
        populate: [
          { path: 'customer', select: 'name' },
          { path: 'technician', select: 'name' },
        ],
      })
      .populate('investigationNotes.admin', 'name')
      .sort({ createdAt: -1 })
      .limit(200),
  })
);

r.patch('/admin/disputes/:id', auth, roles('admin'), async (req, res) => {
  try {
    const d = z
      .object({
        status: z.enum(['open', 'under_review', 'resolved', 'dismissed']),
        resolution: z.string().max(1000).default(''),
      })
      .parse(req.body);
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
    const closing = ['resolved', 'dismissed'].includes(d.status);
    const item = await Dispute.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          ...d,
          ...(closing
            ? { resolvedBy: req.user.id, resolvedAt: new Date() }
            : { resolvedBy: null, resolvedAt: null }),
        },
      },
      { new: true }
    );
    if (!item) return res.status(404).json({ error: 'Dispute not found' });
    await AdminAuditLog.create({
      admin: req.user.id,
      action: 'dispute.' + d.status,
      target: item.id,
      details: d.resolution,
    });
    await notify(item.createdBy, `Your dispute was marked ${d.status}`);
    res.json({ item });
  } catch (e) {
    sendError(res, e);
  }
});

export default asyncSafe(r);

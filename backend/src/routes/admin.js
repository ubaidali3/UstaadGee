// Admin panel: technician verification, suspension, overview and audit log.
import { Router } from 'express';
import { auth, roles } from '../middleware/auth.js';
import {
  AdminAuditLog,
  Booking,
  Dispute,
  RepairRequest,
  User,
  WarrantyClaim,
} from '../models/index.js';
import { z } from 'zod';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { isValidId, sendError, notify } from './helpers.js';

const r = Router();

r.get('/admin/technicians', auth, roles('admin'), async (req, res) =>
  res.json({
    items: await User.find({ role: 'technician' })
      .select(
        'name email verification city area skills address primarySkill skillStatus subtypes suspended avatarUrl createdAt'
      )
      .sort({ createdAt: -1 })
      .limit(200),
  })
);

r.patch('/admin/technicians/:id/verification', auth, roles('admin'), async (req, res) => {
  try {
    const { verification } = z
      .object({ verification: z.enum(['approved', 'rejected', 'pending']) })
      .parse(req.body);
    const item = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'technician' },
      { verification },
      { new: true }
    ).select('name verification');
    if (!item) return res.status(404).json({ error: 'Technician not found' });
    await AdminAuditLog.create({
      admin: req.user.id,
      action: 'technician.verification',
      target: item.id,
      details: verification,
    });
    await notify(item.id, `Verification: ${verification}`);
    res.json({ item });
  } catch (e) {
    sendError(res, e);
  }
});

r.patch('/admin/technicians/:id/suspend', auth, roles('admin'), async (req, res) => {
  try {
    const { suspended } = z.object({ suspended: z.boolean() }).parse(req.body);
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
    const item = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'technician' },
      { $set: { suspended } },
      { new: true }
    ).select('name suspended');
    if (!item) return res.status(404).json({ error: 'Technician not found' });
    await AdminAuditLog.create({
      admin: req.user.id,
      action: suspended ? 'technician.suspend' : 'technician.restore',
      target: item.id,
      details: item.name,
    });
    res.json({ item });
  } catch (e) {
    sendError(res, e);
  }
});

r.get('/admin/overview', auth, roles('admin'), async (req, res) => {
  const [
    users,
    customers,
    technicians,
    pending,
    requests,
    openRequests,
    bookings,
    completed,
    claims,
    disputes,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'customer' }),
    User.countDocuments({ role: 'technician' }),
    User.countDocuments({ role: 'technician', verification: 'pending' }),
    RepairRequest.countDocuments(),
    RepairRequest.countDocuments({ status: 'open' }),
    Booking.countDocuments(),
    Booking.countDocuments({ status: 'completed' }),
    WarrantyClaim.countDocuments({
      status: { $in: ['submitted', 'reviewing', 'revisit_scheduled', 'escalated'] },
    }),
    Dispute.countDocuments({ status: { $in: ['open', 'under_review'] } }),
  ]);
  res.json({
    users,
    customers,
    technicians,
    pending,
    requests,
    openRequests,
    bookings,
    completed,
    openClaims: claims,
    openDisputes: disputes,
  });
});

r.get('/admin/stats', auth, roles('admin'), async (req, res) =>
  res.json({
    users: await User.countDocuments(),
    techniciansPending: await User.countDocuments({ role: 'technician', verification: 'pending' }),
    bookings: await Booking.countDocuments(),
    claims: await WarrantyClaim.countDocuments(),
  })
);

r.get('/admin/audit', auth, roles('admin'), async (req, res) =>
  res.json({
    items: await AdminAuditLog.find().populate('admin', 'name').sort({ createdAt: -1 }).limit(100),
  })
);

export default asyncSafe(r);

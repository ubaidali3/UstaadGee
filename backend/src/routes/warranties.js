// Warranties and warranty claims.
import { Router } from 'express';
import { auth, roles } from '../middleware/auth.js';
import { Booking, Warranty, WarrantyClaim } from '../models/index.js';
import crypto from 'node:crypto';
import { z } from 'zod';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { isValidId, sendError, notify } from './helpers.js';

const r = Router();

r.post('/bookings/:id/warranty', auth, roles('technician'), async (req, res) => {
  try {
    const d = z
      .object({
        coveredFault: z.string().min(5).max(1000),
        exclusions: z.string().max(1000).default('Unrelated damage and misuse excluded'),
      })
      .parse(req.body);
    const b = isValidId(req.params.id) && (await Booking.findById(req.params.id));
    if (!b || String(b.technician) !== req.user.id || b.status !== 'completed')
      return res.status(403).json({ error: 'Completed assigned booking required' });
    const days = b.warrantyDays || 0;
    if (!days) return res.status(409).json({ error: 'No agreed warranty duration' });
    const startsAt = new Date(),
      expiresAt = new Date(startsAt.getTime() + days * 86400000);
    const item = await Warranty.findOneAndUpdate(
      { booking: b.id },
      {
        $setOnInsert: {
          ...d,
          booking: b.id,
          customer: b.customer,
          technician: b.technician,
          number: 'UB-' + crypto.randomBytes(8).toString('hex').toUpperCase(),
          category: b.category,
          startsAt,
          expiresAt,
          days,
        },
      },
      { upsert: true, new: true }
    );
    res.status(201).json({ item });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'Warranty already exists' });
    sendError(res, e);
  }
});

r.get('/warranties', auth, async (req, res) =>
  res.json({
    items: await Warranty.find(
      req.user.role === 'technician' ? { technician: req.user.id } : { customer: req.user.id }
    ).sort({ createdAt: -1 }),
  })
);

r.post('/warranties/:id/claims', auth, roles('customer'), async (req, res) => {
  try {
    const { description } = z.object({ description: z.string().min(10).max(1500) }).parse(req.body);
    const w = isValidId(req.params.id) && (await Warranty.findById(req.params.id));
    if (!w || String(w.customer) !== req.user.id)
      return res.status(403).json({ error: 'Forbidden' });
    if (w.status !== 'active' || new Date() > w.expiresAt)
      return res.status(409).json({ error: 'Warranty expired or inactive' });
    if (
      await WarrantyClaim.exists({
        warranty: w.id,
        status: { $in: ['submitted', 'reviewing', 'revisit_scheduled', 'escalated'] },
      })
    )
      return res.status(409).json({ error: 'An active claim already exists' });
    const item = await WarrantyClaim.create({
      warranty: w.id,
      booking: w.booking,
      customer: w.customer,
      technician: w.technician,
      description,
      history: [{ status: 'submitted', by: req.user.id, at: new Date() }],
    });
    await notify(w.technician, 'New warranty claim');
    res.status(201).json({ item });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'Active claim already exists' });
    sendError(res, e);
  }
});

r.get('/claims', auth, async (req, res) =>
  res.json({
    items: await WarrantyClaim.find(
      req.user.role === 'technician' ? { technician: req.user.id } : { customer: req.user.id }
    ).sort({ createdAt: -1 }),
  })
);

r.patch('/claims/:id/status', auth, async (req, res) => {
  try {
    const { status, note } = z
      .object({
        status: z.enum(['reviewing', 'revisit_scheduled', 'resolved', 'rejected', 'escalated']),
        note: z.string().max(500).default(''),
      })
      .parse(req.body);
    const c = isValidId(req.params.id) && (await WarrantyClaim.findById(req.params.id));
    if (
      !c ||
      !(
        String(c.customer) === req.user.id ||
        String(c.technician) === req.user.id ||
        req.user.role === 'admin'
      )
    )
      return res.status(403).json({ error: 'Forbidden' });
    if (
      (req.user.role === 'technician' &&
        !['reviewing', 'revisit_scheduled', 'rejected'].includes(status)) ||
      (req.user.role === 'customer' && !['resolved', 'escalated'].includes(status))
    )
      return res.status(403).json({ error: 'Transition not permitted' });
    if (['resolved', 'rejected'].includes(c.status))
      return res.status(409).json({ error: 'Claim closed' });
    c.status = status;
    c.history.push({ status, note, by: req.user.id, at: new Date() });
    await c.save();
    res.json({ item: c });
  } catch (e) {
    sendError(res, e);
  }
});

export default asyncSafe(r);

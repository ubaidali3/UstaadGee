// Bookings: direct booking, my bookings, respond, cancel, progress status.
import { Router } from 'express';
import { CATEGORY_SLUGS, categoryLabel, isSubtype } from '../config/categories.js';
import { auth, roles } from '../middleware/auth.js';
import {
  Booking,
  CashPaymentRecord,
  Conversation,
  Notification,
  Review,
  User,
  Warranty,
} from '../models/index.js';
import { bookingForViewer, snapshotAddress } from '../services/address.js';
import {
  requireCurrentLegal,
  serviceTermsDocumentVersions,
  serviceTermsFields,
  serviceTermsMismatch,
} from '../services/legal.js';
import { blockIfMismatch, canServe } from '../services/skill.js';
import { z } from 'zod';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { validate, isValidId, sendError, notify, isParticipant } from './helpers.js';

const r = Router();

r.post('/bookings/direct', auth, roles('customer'), requireCurrentLegal, async (req, res) => {
  try {
    const d = validate(
      z.object({
        technicianId: z.string(),
        category: z.enum(CATEGORY_SLUGS, {
          errorMap: () => ({ message: 'Choose one of the supported repair categories' }),
        }),
        subtype: z.string().max(60).optional(),
        description: z.string().min(15),
        city: z.string().trim().min(2).max(60),
        area: z.string().trim().min(2).max(80),
        preferredAt: z.string().datetime(),
        ...serviceTermsFields,
      }),
      req
    );
    const mm = serviceTermsMismatch(d.serviceTermsVersion);
    if (mm) return res.status(mm.status).json(mm.body);
    if (!isValidId(d.technicianId)) return res.status(400).json({ error: 'Invalid technician' });
    const t = await User.findOne({
      _id: d.technicianId,
      role: 'technician',
      verification: 'approved',
      suspended: false,
    });
    if (!t) return res.status(404).json({ error: 'Approved technician not found' });
    if (!canServe(t, d.category))
      return res.status(400).json({
        error: 'This technician does not provide the selected service category',
        code: 'CATEGORY_MISMATCH',
      });
    if (d.subtype !== undefined && !isSubtype(d.category, d.subtype))
      return res
        .status(400)
        .json({ error: 'That service type does not belong to the selected category' });
    const item = await Booking.create({
      customer: req.user.id,
      technician: t.id,
      category: d.category,
      subtype: d.subtype,
      description: d.description,
      city: d.city,
      area: d.area,
      serviceAddress: snapshotAddress(req.user, d),
      preferredAt: new Date(d.preferredAt),
      source: 'direct',
      serviceTerms: {
        customerAcceptedAt: new Date(),
        customerVersion: d.serviceTermsVersion,
        documentVersions: serviceTermsDocumentVersions(),
      },
      status: 'requested',
    });
    Notification.create({
      user: t.id,
      text: `New booking request: ${categoryLabel(d.category)}`,
    }).catch(() => {});
    res.status(201).json({ item });
  } catch (e) {
    sendError(res, e);
  }
});

r.get('/bookings/mine', auth, async (req, res) => {
  const tech = req.user.role === 'technician';
  const items = await Booking.find(tech ? { technician: req.user.id } : { customer: req.user.id })
    .populate('customer', 'name city')
    .populate('technician', 'name city')
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  const ids = items.map((b) => b._id);
  const [reviews, warranties, cash, convs] = await Promise.all([
    Review.find({ booking: { $in: ids } })
      .select('booking')
      .lean(),
    Warranty.find({ booking: { $in: ids } })
      .select('booking number')
      .lean(),
    CashPaymentRecord.find({ booking: { $in: ids } })
      .select('booking status')
      .lean(),
    Conversation.find({ booking: { $in: ids } })
      .select('booking')
      .lean(),
  ]);
  const by = (a) => new Map(a.map((x) => [String(x.booking), x]));
  const R = by(reviews),
    W = by(warranties),
    C = by(cash),
    V = by(convs);
  res.json({
    items: items
      .map((b) => bookingForViewer(b, req.user))
      .map((b) => ({
        ...b,
        reviewed: R.has(String(b._id)),
        warranty: W.get(String(b._id))?.number || null,
        cashStatus: C.get(String(b._id))?.status || 'pending',
        conversationId: V.get(String(b._id))?._id || null,
      })),
  });
});

r.patch(
  '/bookings/:id/respond',
  auth,
  roles('technician'),
  requireCurrentLegal,
  async (req, res) => {
    try {
      if (req.user.verification !== 'approved')
        return res.status(403).json({ error: 'Technician verification required' });
      const { decision, price, warrantyDays, serviceTermsAccepted, serviceTermsVersion } = validate(
        z.object({
          decision: z.enum(['accept', 'decline']),
          price: z.number().positive().max(10000000).optional(),
          warrantyDays: z.number().int().min(0).max(730).optional(),
          serviceTermsAccepted: z.boolean().optional(),
          serviceTermsVersion: z.string().max(20).optional(),
        }),
        req
      );
      if (decision === 'accept') {
        if (serviceTermsAccepted !== true)
          return res.status(400).json({
            error: 'You must confirm the service terms to accept this booking',
            code: 'SERVICE_TERMS_REQUIRED',
          });
        const mm = serviceTermsMismatch(serviceTermsVersion);
        if (mm) return res.status(mm.status).json(mm.body);
      }
      if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
      const pre = await Booking.findOne({
        _id: req.params.id,
        technician: req.user.id,
        source: 'direct',
        status: 'requested',
      }).select('category');
      if (decision === 'accept' && pre && blockIfMismatch(req, res, pre.category, req.params.id))
        return;
      const item = await Booking.findOneAndUpdate(
        { _id: req.params.id, technician: req.user.id, source: 'direct', status: 'requested' },
        {
          $set: {
            status: decision === 'accept' ? 'confirmed' : 'declined',
            ...(decision === 'accept' && price ? { price } : {}),
            ...(decision === 'accept' && warrantyDays !== undefined ? { warrantyDays } : {}),
            ...(decision === 'accept'
              ? {
                  'serviceTerms.technicianAcceptedAt': new Date(),
                  'serviceTerms.technicianVersion': serviceTermsVersion,
                }
              : {}),
          },
        },
        { new: true }
      );
      if (!item) return res.status(409).json({ error: 'Booking unavailable' });
      Notification.create({
        user: item.customer,
        text:
          decision === 'accept'
            ? 'Your booking request was accepted'
            : 'Your booking request was declined',
      }).catch(() => {});
      res.json({ item: bookingForViewer(item, req.user) });
    } catch (e) {
      sendError(res, e);
    }
  }
);

r.patch('/bookings/:id/cancel', auth, async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  const b = await Booking.findById(req.params.id);
  const mine = b && (String(b.customer) === req.user.id || String(b.technician) === req.user.id);
  if (!mine) return res.status(403).json({ error: 'Forbidden' });
  const item = await Booking.findOneAndUpdate(
    { _id: b.id, status: { $in: ['requested', 'confirmed'] } },
    { $set: { status: 'cancelled' } },
    { new: true }
  );
  if (!item)
    return res.status(409).json({ error: 'Only bookings that have not started can be cancelled' });
  await notify(
    String(b.customer) === req.user.id ? b.technician : b.customer,
    `A ${categoryLabel(b.category)} booking was cancelled`
  );
  res.json({ item: bookingForViewer(item, req.user) });
});

r.patch('/bookings/:id/status', auth, async (req, res) => {
  try {
    const { status } = z
      .object({ status: z.enum(['in_progress', 'awaiting_confirmation', 'completed']) })
      .parse(req.body);
    const b = isValidId(req.params.id) && (await Booking.findById(req.params.id));
    if (!isParticipant(b, req.user)) return res.status(403).json({ error: 'Forbidden' });
    const allowed =
      (status === 'in_progress' && b.status === 'confirmed' && req.user.role === 'technician') ||
      (status === 'awaiting_confirmation' &&
        b.status === 'in_progress' &&
        req.user.role === 'technician') ||
      (status === 'completed' &&
        b.status === 'awaiting_confirmation' &&
        req.user.role === 'customer');
    if (!allowed) return res.status(409).json({ error: 'Invalid status transition' });
    const item = await Booking.findOneAndUpdate(
      { _id: b.id, status: b.status },
      { $set: { status } },
      { new: true }
    );
    if (!item) return res.status(409).json({ error: 'Booking changed; retry' });
    await notify(status === 'completed' ? b.technician : b.customer, `Booking ${status}`);
    res.json({ item: bookingForViewer(item, req.user) });
  } catch (e) {
    sendError(res, e);
  }
});

export default asyncSafe(r);

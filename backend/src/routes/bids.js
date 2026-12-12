// Bids by technicians and accepting a bid.
import { Router } from 'express';
import { auth, roles } from '../middleware/auth.js';
import { Bid, Booking, Notification, RepairRequest, User } from '../models/index.js';
import { snapshotAddress } from '../services/address.js';
import {
  requireCurrentLegal,
  serviceTermsDocumentVersions,
  serviceTermsFields,
  serviceTermsMismatch,
} from '../services/legal.js';
import { blockIfMismatch, canServe } from '../services/skill.js';
import mongoose from 'mongoose';
import { z } from 'zod';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { validate, isValidId, sendError } from './helpers.js';

const r = Router();

const fail = (res, e) => res.status(400).json({ error: e.message || 'Invalid request' });

r.get('/bids/mine', auth, roles('technician'), async (req, res) =>
  res.json({
    items: await Bid.find({ technician: req.user.id })
      .populate('request', 'title category city status')
      .sort({ createdAt: -1 })
      .limit(100),
  })
);

r.post('/requests/:id/bids', auth, roles('technician'), requireCurrentLegal, async (req, res) => {
  try {
    if (req.user.verification !== 'approved')
      return res.status(403).json({ error: 'Technician verification required' });
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
    const request = await RepairRequest.findById(req.params.id);
    if (!request || request.status !== 'open')
      return res.status(409).json({ error: 'Request not open' });
    if (request.customer.equals(req.user.id))
      return res.status(403).json({ error: 'Cannot bid on own request' });
    if (blockIfMismatch(req, res, request.category, request.id)) return;
    const d = validate(
      z.object({
        price: z.number().positive(),
        durationHours: z.number().positive(),
        warrantyDays: z.number().int().min(0),
        message: z.string().max(1000).optional(),
        ...serviceTermsFields,
      }),
      req
    );
    const mm = serviceTermsMismatch(d.serviceTermsVersion);
    if (mm) return res.status(mm.status).json(mm.body);
    const bid = await Bid.create({
      price: d.price,
      durationHours: d.durationHours,
      warrantyDays: d.warrantyDays,
      message: d.message,
      serviceTermsAcceptedAt: new Date(),
      serviceTermsVersion: d.serviceTermsVersion,
      request: request.id,
      technician: req.user.id,
    });
    Notification.create({
      user: request.customer,
      text: `New bid on "${request.title}" from ${req.user.name}`,
    }).catch(() => {});
    res.status(201).json({ item: bid });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'Already bid on this request' });
    sendError(res, e);
  }
});

r.get('/requests/:id/bids', auth, async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  const request = await RepairRequest.findById(req.params.id);
  if (!request || !request.customer.equals(req.user.id))
    return res.status(403).json({ error: 'Not request owner' });
  res.json({
    items: await Bid.find({ request: request.id }).populate(
      'technician',
      'name city skills primarySkill verification'
    ),
  });
});

r.get('/requests/:id/my-bid', auth, roles('technician'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  res.json({ item: await Bid.findOne({ request: req.params.id, technician: req.user.id }) });
});

r.post('/bids/:id/accept', auth, roles('customer'), requireCurrentLegal, async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  let terms;
  try {
    terms = validate(z.object(serviceTermsFields), req);
  } catch (e) {
    return sendError(res, e);
  }
  const mm = serviceTermsMismatch(terms.serviceTermsVersion);
  if (mm) return res.status(mm.status).json(mm.body);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const bid = await Bid.findById(req.params.id).session(session);
      if (!bid || bid.status !== 'pending')
        throw Object.assign(new Error('Bid unavailable'), { status: 409 }); // Re-check the category BEFORE any write: the technician's CURRENT approved skill must still equal the request's category.
      const pending = await RepairRequest.findOne({
        _id: bid.request,
        customer: req.user.id,
      }).session(session);
      if (!pending)
        throw Object.assign(new Error('Request already assigned or not yours'), { status: 409 });
      const bidder = await User.findById(bid.technician).session(session);
      if (!canServe(bidder, pending.category))
        throw Object.assign(new Error('This technician is no longer approved for this category'), {
          status: 403,
        });
      const request = await RepairRequest.findOneAndUpdate(
        { _id: bid.request, customer: req.user.id, status: 'open', acceptedBid: null },
        { $set: { status: 'assigned', acceptedBid: bid.id } },
        { new: true, session }
      );
      if (!request)
        throw Object.assign(new Error('Request already assigned or not yours'), { status: 409 });
      const [booking] = await Booking.create(
        [
          {
            customer: req.user.id,
            technician: bid.technician,
            request: request.id,
            bid: bid.id,
            category: request.category,
            subtype: request.subtype,
            description: request.description,
            city: request.city,
            area: request.area,
            serviceAddress: snapshotAddress(req.user, request),
            price: bid.price,
            warrantyDays: bid.warrantyDays,
            source: 'bid',
            serviceTerms: {
              customerAcceptedAt: new Date(),
              customerVersion: terms.serviceTermsVersion,
              technicianAcceptedAt: bid.serviceTermsAcceptedAt || null,
              technicianVersion: bid.serviceTermsVersion || null,
              documentVersions: serviceTermsDocumentVersions(),
            },
            status: 'confirmed',
          },
        ],
        { session }
      );
      await Bid.updateMany(
        { request: request.id },
        [{ $set: { status: { $cond: [{ $eq: ['$_id', bid._id] }, 'accepted', 'closed'] } } }],
        { session }
      );
      result = booking;
    });
    Notification.create({
      user: result.technician,
      text: 'Your bid was accepted. A booking is confirmed.',
    }).catch(() => {});
    res.status(201).json({ item: result });
  } catch (e) {
    res
      .status(e.status || 409)
      .json({ error: e.status ? e.message : 'Could not accept bid; please retry' });
  } finally {
    await session.endSession();
  }
});

r.patch('/bids/:id', auth, roles('technician'), async (req, res) => {
  try {
    if (!isValidId(req.params.id)) throw Error('Invalid ID');
    const update = {};
    for (const k of ['price', 'durationHours', 'warrantyDays', 'message'])
      if (req.body[k] !== undefined) update[k] = req.body[k];
    if (!Object.keys(update).length) throw Error('No changes');
    if (
      ['price', 'durationHours'].some(
        (k) => update[k] !== undefined && (!Number.isFinite(update[k]) || update[k] <= 0)
      ) ||
      (update.warrantyDays !== undefined &&
        (!Number.isInteger(update.warrantyDays) || update.warrantyDays < 0)) ||
      (update.message !== undefined &&
        (typeof update.message !== 'string' || update.message.length > 1000))
    )
      throw Error('Invalid bid');
    const item = await Bid.findOneAndUpdate(
      { _id: req.params.id, technician: req.user.id, status: 'pending' },
      { $set: update },
      { new: true, runValidators: true }
    );
    res
      .status(item ? 200 : 409)
      .json(item ? { item } : { error: 'Only pending bids can be edited' });
  } catch (e) {
    fail(res, e);
  }
});

r.delete('/bids/:id', auth, roles('technician'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  const item = await Bid.findOneAndUpdate(
    { _id: req.params.id, technician: req.user.id, status: 'pending' },
    { $set: { status: 'withdrawn' } },
    { new: true }
  );
  res
    .status(item ? 200 : 409)
    .json(item ? { item } : { error: 'Only pending bids can be withdrawn' });
});

export default asyncSafe(r);

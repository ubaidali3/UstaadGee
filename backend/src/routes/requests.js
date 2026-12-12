// Repair requests: list, post, view, edit, delete.
import { Router } from 'express';
import { CATEGORY_SLUGS, categoryLabel, isCategory, isSubtype } from '../config/categories.js';
import { auth, roles } from '../middleware/auth.js';
import { Bid, Notification, RepairRequest, User } from '../models/index.js';
import { requireCurrentLegal } from '../services/legal.js';
import {
  blockIfMismatch,
  isSkillApproved,
  logViolation,
  optionalAuth,
  publicJobBrowsing,
} from '../services/skill.js';
import { z } from 'zod';
import { isOwnImageUrl } from '../services/security.js';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { validate, isValidId, sendError } from './helpers.js';

const r = Router();

const allowedImage = isOwnImageUrl;

const fail = (res, e) => res.status(400).json({ error: e.message || 'Invalid request' });

r.get('/requests', optionalAuth, async (req, res) => {
  if (!req.user && !publicJobBrowsing())
    return res.status(401).json({ error: 'Sign in to browse jobs' });
  const q = { status: 'open' };
  const esc = (x) =>
    String(x)
      .trim()
      .slice(0, 60)
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (req.query.category) {
    if (!isCategory(String(req.query.category)))
      return res.status(400).json({ error: 'Unknown category' });
    q.category = String(req.query.category);
  }
  // STRICT MATCHING: a technician only ever receives requests in their own approved category. The skill comes from the database, never from the client.
  if (req.user?.role === 'technician') {
    if (!isSkillApproved(req.user)) return res.json({ items: [], needsSkill: true });
    if (q.category && q.category !== req.user.primarySkill)
      logViolation(req, 'category_param_override', { requestedCategory: q.category });
    q.category = req.user.primarySkill;
  }
  if (req.query.city) q.city = new RegExp('^' + esc(req.query.city) + '$', 'i');
  if (req.query.area) q.area = new RegExp('^' + esc(req.query.area) + '$', 'i');
  if (req.query.q) {
    const rx = new RegExp(esc(req.query.q), 'i');
    q.$or = [{ title: rx }, { description: rx }, { area: rx }];
  }
  // `customer` is omitted: open requests are public, so the requester's identity must not be.
  const items = await RepairRequest.find(q)
    .select('-acceptedBid -customer')
    .sort({ createdAt: -1 })
    .limit(60)
    .lean();
  const counts = await Bid.aggregate([
    { $match: { request: { $in: items.map((x) => x._id) }, status: 'pending' } },
    { $group: { _id: '$request', n: { $sum: 1 } } },
  ]);
  const m = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ items: items.map((x) => ({ ...x, bidCount: m.get(String(x._id)) || 0 })) });
});

r.post('/requests', auth, roles('customer'), requireCurrentLegal, async (req, res) => {
  try {
    const d = validate(
      z.object({
        title: z.string().min(5).max(150),
        description: z.string().min(15).max(3000),
        category: z.enum(CATEGORY_SLUGS, {
          errorMap: () => ({ message: 'Choose one of the supported repair categories' }),
        }),
        subtype: z.string().max(60).optional(),
        city: z.string().trim().min(2).max(60),
        area: z.string().trim().min(2).max(80),
        images: z.array(z.string().url()).max(5).optional(),
      }),
      req
    );
    if (d.subtype !== undefined && !isSubtype(d.category, d.subtype))
      return res
        .status(400)
        .json({ error: 'That service type does not belong to the selected category' });
    const item = await RepairRequest.create({ ...d, customer: req.user.id });
    // Only approved technicians of this exact category in the same city are told about the new request.
    User.find({
      role: 'technician',
      verification: 'approved',
      suspended: false,
      skillStatus: 'approved',
      primarySkill: d.category,
      city: new RegExp('^' + d.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'),
    })
      .select('_id')
      .limit(200)
      .lean()
      .then(
        (ts) =>
          ts.length &&
          Notification.insertMany(
            ts.map((t) => ({
              user: t._id,
              text: `New ${categoryLabel(d.category)} request in ${d.area}, ${d.city}: ${d.title}`,
            }))
          )
      )
      .catch(() => {});
    res.status(201).json({ item });
  } catch (e) {
    sendError(res, e);
  }
});

r.get('/requests/mine', auth, roles('customer'), async (req, res) =>
  res.json({ items: await RepairRequest.find({ customer: req.user.id }).sort({ createdAt: -1 }) })
);

// Single request (the old UI downloaded the first 50 open requests and searched them in the browser).
r.get('/requests/:id', optionalAuth, async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  if (!req.user && !publicJobBrowsing())
    return res.status(401).json({ error: 'Sign in to view jobs' });
  // Public endpoint: never include the customer's identity (id, name, city) here.
  const item = await RepairRequest.findById(req.params.id).select('-acceptedBid -customer').lean();
  if (!item || item.status === 'cancelled')
    return res.status(404).json({ error: 'Request not found' });
  // STRICT MATCHING: a technician cannot open a request outside their approved category, even with its exact ID.
  if (blockIfMismatch(req, res, item.category, item._id)) return;
  const bidCount = await Bid.countDocuments({
    request: item._id,
    status: { $in: ['pending', 'accepted'] },
  });
  res.json({ item: { ...item, bidCount } });
});

r.patch('/requests/:id', auth, roles('customer'), async (req, res) => {
  try {
    if (!isValidId(req.params.id)) throw Error('Invalid ID');
    const allowed = ['title', 'description', 'city', 'area', 'images']; // category/subtype cannot change once posted
    if (req.body?.category !== undefined || req.body?.subtype !== undefined)
      throw Error(
        'The repair category cannot be changed after posting. Cancel and post a new request instead.'
      );
    const update = Object.fromEntries(
      Object.entries(req.body).filter(([k]) => allowed.includes(k))
    );
    if (!Object.keys(update).length) throw Error('No changes');
    for (const k of allowed.filter((x) => x !== 'images'))
      if (
        update[k] !== undefined &&
        (typeof update[k] !== 'string' || update[k].trim().length < 2 || update[k].length > 3000)
      )
        throw Error('Invalid ' + k);
    if (
      update.images !== undefined &&
      (!Array.isArray(update.images) ||
        update.images.length > 5 ||
        !update.images.every(allowedImage))
    )
      throw Error('Invalid images');
    const item = await RepairRequest.findOneAndUpdate(
      { _id: req.params.id, customer: req.user.id, status: 'open' },
      { $set: update },
      { new: true, runValidators: true }
    );
    res
      .status(item ? 200 : 409)
      .json(item ? { item } : { error: 'Only open requests can be edited' });
  } catch (e) {
    fail(res, e);
  }
});

r.delete('/requests/:id', auth, roles('customer'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  const item = await RepairRequest.findOneAndUpdate(
    { _id: req.params.id, customer: req.user.id, status: 'open' },
    { $set: { status: 'cancelled' } },
    { new: true }
  );
  res
    .status(item ? 200 : 409)
    .json(item ? { item } : { error: 'Only open requests can be cancelled' });
});

export default asyncSafe(r);

// Public technician list and technician profile.
import { Router } from 'express';
import { CATEGORY_SLUGS, isCategory } from '../config/categories.js';
import { Booking, Review, User } from '../models/index.js';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { isValidId } from './helpers.js';

const r = Router();

r.get('/technicians', async (req, res) => {
  const q = {
    role: 'technician',
    verification: 'approved',
    suspended: false,
    skillStatus: 'approved',
    primarySkill: { $in: CATEGORY_SLUGS },
  };
  const esc = (x) =>
    String(x)
      .trim()
      .slice(0, 60)
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (req.query.category) {
    if (!isCategory(String(req.query.category)))
      return res.status(400).json({ error: 'Unknown category' });
    q.primarySkill = String(req.query.category);
  }
  if (req.query.city) q.city = new RegExp('^' + esc(req.query.city) + '$', 'i');
  if (req.query.area) q.area = new RegExp('^' + esc(req.query.area) + '$', 'i');
  const s = String(req.query.q || '')
    .trim()
    .slice(0, 60);
  if (s) {
    const rx = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    q.$or = [{ name: rx }, { skills: rx }, { city: rx }, { area: rx }];
  }
  const users = await User.find(q)
    .select('name city area skills primarySkill subtypes avatarUrl portfolioImages createdAt')
    .limit(60)
    .lean();
  const stats = await Review.aggregate([
    { $match: { technician: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$technician', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const map = new Map(stats.map((x) => [String(x._id), x]));
  const items = users.map((u) => {
    const m = map.get(String(u._id));
    return { ...u, rating: m ? Math.round(m.avg * 10) / 10 : null, reviewCount: m?.count || 0 };
  });
  items.sort((a, b) => (b.rating || 0) - (a.rating || 0) || b.reviewCount - a.reviewCount);
  res.json({ items });
});

// Public technician profile with reviews.
r.get('/technicians/:id', async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  const t = await User.findOne({
    _id: req.params.id,
    role: 'technician',
    verification: 'approved',
    suspended: false,
  })
    .select('name city area skills primarySkill subtypes avatarUrl portfolioImages createdAt')
    .lean();
  if (!t) return res.status(404).json({ error: 'Technician not found' });
  const reviews = await Review.find({ technician: t._id })
    .populate('customer', 'name')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  const done = await Booking.countDocuments({ technician: t._id, status: 'completed' });
  const avg = reviews.length
    ? Math.round((reviews.reduce((s, x) => s + x.rating, 0) / reviews.length) * 10) / 10
    : null;
  res.json({
    item: {
      ...t,
      rating: avg,
      reviewCount: reviews.length,
      completedJobs: done,
      reviews: reviews.map((x) => ({
        _id: x._id,
        rating: x.rating,
        comment: x.comment,
        createdAt: x.createdAt,
        customer: x.customer?.name?.split(' ')[0] || 'Customer',
      })),
    },
  });
});

export default asyncSafe(r);

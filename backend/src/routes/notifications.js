// In-app notifications.
import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { Notification } from '../models/index.js';
import { asyncSafe } from '../middleware/asyncSafe.js';

const r = Router();

r.get('/notifications', auth, async (req, res) =>
  res.json({
    items: await Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(100),
  })
);

r.get('/notifications/unread-count', auth, async (req, res) =>
  res.json({ count: await Notification.countDocuments({ user: req.user.id, read: false }) })
);

r.patch('/notifications/read-all', auth, async (req, res) => {
  await Notification.updateMany({ user: req.user.id, read: false }, { $set: { read: true } });
  res.json({ ok: true });
});

r.patch('/notifications/:id/read', auth, async (req, res) => {
  const item = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    { read: true },
    { new: true }
  );
  res.status(item ? 200 : 404).json(item ? { item } : { error: 'Not found' });
});

export default asyncSafe(r);

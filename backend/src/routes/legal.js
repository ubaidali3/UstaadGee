import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { auth, roles } from '../middleware/auth.js';
import { asyncSafe } from '../middleware/asyncSafe.js';
import { isValidId, sendError } from './helpers.js';
import {
  User,
  Booking,
  Conversation,
  Message,
  Warranty,
  WarrantyClaim,
  Dispute,
  AdminAuditLog,
  LegalAcceptance,
} from '../models/index.js';
import { LEGAL_DOCUMENTS, REQUIRED_BY_ROLE, SERVICE_TERMS_VERSION } from '../config/legal.js';
import {
  assertAcceptance,
  recordAcceptances,
  legalStatusFor,
  buildStatus,
  acceptedDocumentsSchema,
} from '../services/legal.js';

const r = Router();
const esc = (x) =>
  String(x)
    .trim()
    .slice(0, 60)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- Public ----------
// Current versions and dates of every legal document (no personal data).
r.get('/legal/documents', (_req, res) =>
  res.json({
    documents: Object.entries(LEGAL_DOCUMENTS).map(([type, d]) => ({ type, ...d })),
    required: REQUIRED_BY_ROLE,
    serviceTermsVersion: SERVICE_TERMS_VERSION,
  })
);

// ---------- Signed-in user ----------
// What I have accepted, and what (if anything) I still need to accept.
r.get('/legal/my-status', auth, async (req, res) => res.json(await legalStatusFor(req.user)));

// Accept the latest versions (used when documents are updated, and for accounts created before this system existed).
r.post('/legal/accept', auth, roles('customer', 'technician'), async (req, res) => {
  try {
    const { acceptedDocuments } = z
      .object({ acceptedDocuments: acceptedDocumentsSchema })
      .parse(req.body);
    let documents;
    try {
      documents = assertAcceptance(req.user.role, acceptedDocuments);
    } catch (e) {
      return res
        .status(e.status || 400)
        .json({ error: e.publicMessage || e.message, ...(e.code ? { code: e.code } : {}) });
    }
    await recordAcceptances({
      userId: req.user._id,
      role: req.user.role,
      documents,
      source: 'reacceptance',
    });
    res.status(201).json(await legalStatusFor(req.user));
  } catch (e) {
    sendError(res, e);
  }
});

// ---------- Admin: legal acceptance ----------
// Per-user acceptance status. Loads up to 500 most recent customer/technician accounts, then filters in memory.
r.get('/admin/legal/acceptances', auth, roles('admin'), async (req, res) => {
  const q = { role: { $in: ['customer', 'technician'] } };
  if (['customer', 'technician'].includes(req.query.role)) q.role = req.query.role;
  const s = esc(req.query.q || '');
  if (s) {
    const rx = new RegExp(s, 'i');
    q.$or = [{ name: rx }, { email: rx }];
  }
  const users = await User.find(q)
    .select('name email role createdAt suspended')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  const recs = users.length
    ? await LegalAcceptance.find({ user: { $in: users.map((u) => u._id) } })
        .sort({ acceptedAt: -1 })
        .lean()
    : [];
  const by = new Map();
  for (const x of recs) {
    const k = String(x.user);
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(x);
  }
  let items = users.map((u) => {
    const history = by.get(String(u._id)) || [];
    const st = buildStatus(u.role, history);
    return {
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
      suspended: u.suspended,
      status: !history.length ? 'missing' : st.compliant ? 'current' : 'outdated',
      documents: st.required,
      lastAcceptedAt: history[0]?.acceptedAt || null,
    };
  });
  const summary = {
    total: items.length,
    current: items.filter((i) => i.status === 'current').length,
    outdated: items.filter((i) => i.status === 'outdated').length,
    missing: items.filter((i) => i.status === 'missing').length,
  };
  if (['current', 'outdated', 'missing'].includes(req.query.status))
    items = items.filter((i) => i.status === req.query.status);
  res.json({ summary, items: items.slice(0, 200) });
});
// Complete (append-only) acceptance history for one user.
r.get('/admin/legal/users/:id', auth, roles('admin'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  const u = await User.findById(req.params.id).select('name email role createdAt').lean();
  if (!u || !REQUIRED_BY_ROLE[u.role]) return res.status(404).json({ error: 'User not found' });
  const history = await LegalAcceptance.find({ user: u._id }).sort({ acceptedAt: -1 }).lean();
  res.json({
    user: { _id: u._id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt },
    ...buildStatus(u.role, history),
  });
});

// ---------- Admin: dispute investigation ----------
// Booking details, the booking chat, warranty and claims for one report. Opening this is written to the audit log
// because it exposes private messages; messages are only reachable through a filed report.
r.get('/admin/disputes/:id/context', auth, roles('admin'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
  const d = await Dispute.findById(req.params.id).lean();
  if (!d) return res.status(404).json({ error: 'Dispute not found' });
  const booking = await Booking.findById(d.booking)
    .populate('customer', 'name email suspended')
    .populate('technician', 'name email suspended verification')
    .lean();
  if (!booking) return res.json({ booking: null, messages: [], warranty: null, claims: [] });
  const conv = await Conversation.findOne({ booking: booking._id }).lean();
  const [msgs, warranty, claims] = await Promise.all([
    conv ? Message.find({ conversation: conv._id }).sort({ createdAt: 1 }).limit(300).lean() : [],
    Warranty.findOne({ booking: booking._id }).lean(),
    WarrantyClaim.find({ booking: booking._id }).sort({ createdAt: -1 }).lean(),
  ]);
  await AdminAuditLog.create({
    admin: req.user.id,
    action: 'dispute.view_context',
    target: String(d._id),
    details: `Viewed booking details${conv ? ' and chat' : ''}`,
  });
  res.json({
    booking,
    warranty,
    claims,
    messages: msgs.map((m) => ({
      _id: m._id,
      from: String(m.sender) === String(booking.customer?._id) ? 'customer' : 'technician',
      text: m.text,
      createdAt: m.createdAt,
    })),
  });
});
// Add an investigation note (append-only). The first note moves an "open" report to "under_review".
r.post('/admin/disputes/:id/notes', auth, roles('admin'), async (req, res) => {
  try {
    const { note } = z.object({ note: z.string().trim().min(3).max(2000) }).parse(req.body);
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid ID' });
    const cur = await Dispute.findById(req.params.id).select('status');
    if (!cur) return res.status(404).json({ error: 'Dispute not found' });
    const item = await Dispute.findByIdAndUpdate(
      req.params.id,
      {
        $push: { investigationNotes: { admin: req.user.id, note, at: new Date() } },
        ...(cur.status === 'open' ? { $set: { status: 'under_review' } } : {}),
      },
      { new: true }
    ).populate('investigationNotes.admin', 'name');
    await AdminAuditLog.create({
      admin: req.user.id,
      action: 'dispute.note',
      target: item.id,
      details: note.slice(0, 200),
    });
    res.status(201).json({ item });
  } catch (e) {
    sendError(res, e);
  }
});

export default asyncSafe(r);

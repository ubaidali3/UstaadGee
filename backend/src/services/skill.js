import jwt from 'jsonwebtoken';
import { User, SecurityEvent } from '../models/index.js';
import { isCategory } from '../config/categories.js';

/** A technician may work only if their skill is an admin-approved fixed category. Anything else = not approved. */
export const isSkillApproved = (u) =>
  !!u && u.role === 'technician' && u.skillStatus === 'approved' && isCategory(u.primarySkill);
/** The ONLY matching rule: request/booking category === technician.primarySkill (and the skill is approved). */
export const canServe = (u, category) => isSkillApproved(u) && u.primarySkill === category;

export const logViolation = (req, type, extra = {}) =>
  SecurityEvent.create({
    user: req.user?.id,
    type,
    route: `${req.method} ${req.baseUrl || ''}${req.path}`.slice(0, 120),
    technicianSkill: req.user?.primarySkill || null,
    ...extra,
  }).catch(() => {});

/** Like `auth`, but anonymous visitors are allowed. Always loads the user fresh from the database. */
export async function optionalAuth(req, _res, next) {
  try {
    const token = req.cookies?.access_token;
    if (token) {
      const p = jwt.verify(token, process.env.JWT_SECRET);
      const u = await User.findById(p.sub);
      if (u && !u.suspended) req.user = u;
    }
  } catch {}
  next();
}

// PUBLIC_JOB_BROWSING=false makes the job list/detail require sign-in (default: public, as before).
export const publicJobBrowsing = () =>
  String(process.env.PUBLIC_JOB_BROWSING ?? 'true').toLowerCase() !== 'false';

/** Sends the standard 403 for a technician who tries to touch a category that is not theirs. Returns true if blocked. */
export function blockIfMismatch(req, res, category, targetId) {
  if (req.user?.role !== 'technician') return false;
  if (!isSkillApproved(req.user)) {
    logViolation(req, 'skill_not_approved', {
      targetId: String(targetId || ''),
      requestedCategory: category,
    });
    res.status(403).json({
      error:
        'Your specialization has not been approved yet. Ask an admin to approve your skill before working on jobs.',
      code: 'SKILL_NOT_APPROVED',
    });
    return true;
  }
  if (req.user.primarySkill !== category) {
    logViolation(req, 'category_mismatch', {
      targetId: String(targetId || ''),
      requestedCategory: category,
    });
    res.status(403).json({
      error: 'This job is outside your approved specialization.',
      code: 'CATEGORY_MISMATCH',
    });
    return true;
  }
  return false;
}

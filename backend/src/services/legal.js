import { z } from 'zod';
import { LegalAcceptance } from '../models/index.js';
import {
  LEGAL_DOCUMENTS,
  LEGAL_DOC_TYPES,
  REQUIRED_BY_ROLE,
  SERVICE_TERMS_VERSION,
  SERVICE_TERMS_DOCS,
  enforceReacceptance,
} from '../config/legal.js';

const legalError = (status, publicMessage, code) =>
  Object.assign(new Error(publicMessage), { status, publicMessage, code });

export const acceptedDocumentsSchema = z
  .array(z.object({ type: z.enum(LEGAL_DOC_TYPES), version: z.string().min(1).max(20) }))
  .max(20);

const nameList = (types) =>
  types
    .map((t) => LEGAL_DOCUMENTS[t].title)
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1');

/**
 * Validates a client's claim that it accepted documents. The SERVER decides what is required for the role and what
 * the current versions are; the client only says what it was shown. Throws an error with .status/.publicMessage.
 * Returns a de-duplicated list of {type,version} (required documents first).
 */
export function assertAcceptance(role, documents) {
  const required = REQUIRED_BY_ROLE[role];
  if (!required) throw legalError(400, 'This account type does not need to accept legal documents');
  const parsed = acceptedDocumentsSchema.safeParse(documents);
  if (!parsed.success || !parsed.data.length)
    throw legalError(
      400,
      `You must agree to the ${nameList(required)} to continue.`,
      'LEGAL_ACCEPTANCE_REQUIRED'
    );
  const byType = new Map();
  for (const d of parsed.data) byType.set(d.type, d.version);
  const missing = required.filter((t) => !byType.has(t));
  if (missing.length)
    throw legalError(
      400,
      `You must agree to the ${nameList(missing)} to continue.`,
      'LEGAL_ACCEPTANCE_REQUIRED'
    );
  for (const [type, version] of byType)
    if (version !== LEGAL_DOCUMENTS[type].version)
      throw legalError(
        409,
        `The ${LEGAL_DOCUMENTS[type].title} was updated. Please refresh the page, read the latest version and agree again.`,
        'LEGAL_VERSION_MISMATCH'
      );
  return [...byType].map(([type, version]) => ({ type, version }));
}

/** Inserts acceptance rows. Re-recording an already accepted version is a harmless no-op (unique index). */
export async function recordAcceptances({
  userId,
  role,
  documents,
  acceptedAt = new Date(),
  source,
}) {
  const rows = documents.map((d) => ({
    user: userId,
    role,
    documentType: d.type,
    version: d.version,
    acceptedAt,
    source,
  }));
  try {
    await LegalAcceptance.insertMany(rows, { ordered: false });
  } catch (e) {
    const dupOnly =
      e?.code === 11000 ||
      (Array.isArray(e?.writeErrors) &&
        e.writeErrors.length &&
        e.writeErrors.every((w) => (w.code ?? w.err?.code) === 11000));
    if (!dupOnly) throw e;
  }
}

/** What the user has accepted vs. what is currently required for their role. */
export async function legalStatusFor(user) {
  const history = await LegalAcceptance.find({ user: user.id }).sort({ acceptedAt: -1 }).lean();
  return buildStatus(user.role, history);
}
export function buildStatus(role, history) {
  const required = REQUIRED_BY_ROLE[role] || [];
  const documents = required.map((type) => {
    const meta = LEGAL_DOCUMENTS[type];
    const current = history.find((h) => h.documentType === type && h.version === meta.version);
    const latest = history.find((h) => h.documentType === type);
    return {
      type,
      title: meta.title,
      currentVersion: meta.version,
      acceptedVersion: (current || latest)?.version || null,
      acceptedAt: (current || latest)?.acceptedAt || null,
      upToDate: !!current,
    };
  });
  const pending = documents.filter((d) => !d.upToDate).map((d) => d.type);
  return {
    role,
    required: documents,
    pending,
    compliant: pending.length === 0,
    history: history.map((h) => ({
      documentType: h.documentType,
      title: LEGAL_DOCUMENTS[h.documentType]?.title || h.documentType,
      version: h.version,
      acceptedAt: h.acceptedAt,
      source: h.source,
    })),
  };
}

/** Express middleware. Only active when LEGAL_ENFORCE_REACCEPTANCE=true; otherwise users just see a prompt. */
export async function requireCurrentLegal(req, res, next) {
  try {
    if (!enforceReacceptance() || !REQUIRED_BY_ROLE[req.user.role]) return next();
    const status = await legalStatusFor(req.user);
    if (status.compliant) return next();
    return res.status(403).json({
      error: `Please review and accept the latest ${nameList(status.pending)} before continuing.`,
      code: 'LEGAL_REACCEPT_REQUIRED',
      pending: status.pending,
    });
  } catch (e) {
    next(e);
  }
}

// ---- Booking-level service terms ----
export const serviceTermsFields = {
  serviceTermsAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must confirm the service terms to continue' }),
  }),
  serviceTermsVersion: z.string().min(1).max(20),
};
/** 409 payload when the client confirmed an out-of-date summary, otherwise null. */
export const serviceTermsMismatch = (version) =>
  version === SERVICE_TERMS_VERSION
    ? null
    : {
        status: 409,
        body: {
          error: 'The service terms were updated. Please refresh the page and review them again.',
          code: 'SERVICE_TERMS_VERSION_MISMATCH',
        },
      };
export const serviceTermsDocumentVersions = () =>
  Object.fromEntries(SERVICE_TERMS_DOCS.map((t) => [t, LEGAL_DOCUMENTS[t].version]));
export { SERVICE_TERMS_VERSION };

// Single source of truth (backend) for legal document types, current versions and who must accept what.
// To publish a new version of a document: bump `version` and `lastUpdated` here AND in
// frontend/src/legal/legalContent.js. Existing users are then shown a prompt to accept the new version
// (and, if LEGAL_ENFORCE_REACCEPTANCE=true, blocked from new activity until they do).
// Acceptance records are append-only, so older acceptances are never overwritten.

export const LEGAL_DOCUMENTS = {
  terms: {
    title: 'Terms & Conditions',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  customer_agreement: {
    title: 'Customer Agreement',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  technician_agreement: {
    title: 'Technician Agreement',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  privacy: {
    title: 'Privacy Policy',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  cancellation: {
    title: 'Cancellation Policy',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  warranty: {
    title: 'Warranty Policy',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  refund_payment: {
    title: 'Refund and Payment Policy',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
};

export const LEGAL_DOC_TYPES = Object.keys(LEGAL_DOCUMENTS);

// Documents a user must have accepted (at the current version) for their role.
export const REQUIRED_BY_ROLE = {
  customer: ['terms', 'customer_agreement', 'privacy'],
  technician: ['terms', 'technician_agreement', 'privacy'],
};

// Version of the short "service terms" summary that both parties confirm when a booking is confirmed.
export const SERVICE_TERMS_VERSION = '1.0';

// Policy documents the booking-level service terms refer to; their versions are stored on the booking.
export const SERVICE_TERMS_DOCS = ['terms', 'cancellation', 'warranty', 'refund_payment'];

export const DISPUTE_TYPES = [
  'property_damage',
  'poor_workmanship',
  'unauthorized_charges',
  'technician_misconduct',
  'customer_misconduct',
  'safety_incident',
  'warranty_dispute',
  'other',
];
// Which side may file which kind of report. Anything not listed can be filed by either participant.
export const DISPUTE_TYPE_ROLES = {
  poor_workmanship: ['customer'],
  unauthorized_charges: ['customer'],
  technician_misconduct: ['customer'],
  customer_misconduct: ['technician'],
};

export const enforceReacceptance = () =>
  String(process.env.LEGAL_ENFORCE_REACCEPTANCE || '').toLowerCase() === 'true';

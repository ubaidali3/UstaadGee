import { z } from 'zod';

export const ADDRESS_FIELDS = [
  'country',
  'province',
  'city',
  'area',
  'street',
  'houseNumber',
  'landmark',
  'postalCode',
];
const text = (label, min, max) =>
  z
    .string({ required_error: `${label} is required`, invalid_type_error: `${label} is invalid` })
    .trim()
    .min(min, min <= 2 ? `${label} is required` : `${label} is too short`)
    .max(max, `${label} is too long`)
    .refine((v) => !/[<>\u0000-\u001f]/.test(v), `${label} contains invalid characters`);

// Required: country, province, city, area, street, house/building number, landmark. Optional: postal code.
export const addressSchema = z
  .object({
    country: text('Country', 2, 60),
    province: text('Province / State', 2, 60),
    city: text('City', 2, 60),
    area: text('Area / Locality', 2, 80),
    street: text('Street / Road name', 3, 120),
    houseNumber: text('House / Building number', 1, 40),
    landmark: text('Nearby landmark', 3, 120),
    postalCode: z
      .string()
      .trim()
      .max(10, 'Postal code is too long')
      .regex(
        /^[A-Za-z0-9 -]*$/,
        'Postal code can only contain letters, numbers, spaces and hyphens'
      )
      .optional()
      .default(''),
  })
  .strict();

export const pickAddress = (a) =>
  Object.fromEntries(ADDRESS_FIELDS.map((k) => [k, a?.[k] || '']).filter(([, v]) => v !== ''));
export const isCompleteAddress = (a) =>
  !!a &&
  ['country', 'province', 'city', 'area', 'street', 'houseNumber', 'landmark'].every((k) =>
    String(a[k] || '').trim()
  );

/** Address for a user, falling back to the legacy city/area fields so old accounts keep a location. */
export function addressOf(user) {
  const a = user?.address?.toObject?.() || user?.address || {};
  return { ...pickAddress(a), city: a.city || user?.city || '', area: a.area || user?.area || '' };
}
export const formatAddress = (a) =>
  [
    a.houseNumber && `House/Building ${a.houseNumber}`,
    a.street,
    a.landmark && `Near ${a.landmark}`,
    a.area,
    a.city,
    a.province,
    a.country,
    a.postalCode,
  ]
    .filter(Boolean)
    .join(', ');

// Statuses in which the technician may see the customer's full address (the booking has been accepted and is live/finished).
const REVEAL = ['confirmed', 'in_progress', 'awaiting_confirmation', 'completed'];
const sameText = (a, b) =>
  String(a || '')
    .trim()
    .toLowerCase() ===
  String(b || '')
    .trim()
    .toLowerCase();

/** Address saved on a booking: the full profile address only when it is for the same city and area as the request. */
export function snapshotAddress(customer, { city, area }) {
  const a = addressOf(customer);
  if (isCompleteAddress(a) && sameText(a.city, city) && sameText(a.area, area)) return a;
  return { city, area };
}

/**
 * PRIVACY: remove the customer's street/house/landmark from a booking unless the viewer is allowed to see it.
 * Technicians only get city+area until the booking is accepted (and lose it again if it is cancelled/declined).
 */
export function bookingForViewer(b, viewer) {
  const o = b?.toObject ? b.toObject() : { ...b };
  if (viewer?.role === 'technician' && o.serviceAddress && !REVEAL.includes(o.status)) {
    o.serviceAddress = {
      city: o.serviceAddress.city || o.city,
      area: o.serviceAddress.area || o.area,
    };
  }
  return o;
}

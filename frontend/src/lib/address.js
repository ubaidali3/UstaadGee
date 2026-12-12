export const PROVINCES = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Gilgit-Baltistan',
  'Azad Jammu & Kashmir',
  'Islamabad Capital Territory',
];

export const emptyAddress = (a = {}) => ({
  country: a.country || 'Pakistan',
  province: a.province || '',
  city: a.city || '',
  area: a.area || '',
  street: a.street || '',
  houseNumber: a.houseNumber || '',
  landmark: a.landmark || '',
  postalCode: a.postalCode || '',
});

export const isCompleteAddress = (a) =>
  !!a &&
  ['country', 'province', 'city', 'area', 'street', 'houseNumber', 'landmark'].every((k) =>
    String(a[k] || '').trim()
  );

export const formatAddress = (a = {}) =>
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

const ADDR_RULES = {
  country: ['Country', 2],
  province: ['Province / State', 2],
  city: ['City', 2],
  area: ['Area / Locality', 2],
  street: ['Street / Road name', 3],
  houseNumber: ['House / Building number', 1],
  landmark: ['Nearby landmark', 3],
};

export function validateAddress(a) {
  const e = {};
  for (const [k, [label, min]] of Object.entries(ADDR_RULES)) {
    const v = String(a[k] || '').trim();
    if (!v) e[k] = `${label} is required`;
    else if (v.length < min) e[k] = `${label} is too short`;
  }
  if (a.postalCode && !/^[A-Za-z0-9 -]{0,10}$/.test(a.postalCode.trim()))
    e.postalCode = 'Use up to 10 letters, numbers, spaces or hyphens';
  return e;
}

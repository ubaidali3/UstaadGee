import React from 'react';
import { SERVICE_TERMS_VERSION } from '../../legal/legalContent.js';
import { categoryLabel, money } from '../../lib.js';
import { DocLinks } from './DocLinks.jsx';

/**
 * Booking-confirmation summary + required checkbox. Shown to the customer (when accepting a bid or requesting a
 * direct booking) and to the technician (when bidding or accepting a direct booking).
 * The parent keeps `checked` and sends { serviceTermsAccepted, serviceTermsVersion } to the API; the server re-validates.
 */
export function ServiceTermsConfirm({
  role,
  category,
  description,
  price,
  priceNote,
  warrantyDays,
  warrantyNote,
  checked,
  onChange,
}) {
  const rows = [
    ['Agreed service', category ? categoryLabel(category) : 'Not specified'],
    [
      'Description of work',
      description
        ? description.length > 220
          ? `${description.slice(0, 220)}…`
          : description
        : 'As described in the request',
    ],
    [
      'Agreed price',
      price
        ? `${money(price)} (cash, paid directly to the technician after the work is done)`
        : priceNote || 'To be agreed',
    ],
    [
      'Warranty',
      warrantyDays > 0
        ? `${warrantyDays} day${warrantyDays === 1 ? '' : 's'}, recorded on UstaadBid after the job`
        : warrantyNote || (warrantyDays === 0 ? 'No warranty offered' : 'To be agreed'),
    ],
    [
      'Additional charges',
      'Extra work or charges must be approved by the customer before the work is done, and recorded in the booking chat. Customers do not have to pay for extras they did not approve.',
    ],
    [
      'Cancellation',
      'Either side can cancel before work starts. After work has started, use “Report a problem” instead.',
    ],
    [
      'Property damage',
      'A technician may be held responsible for damage caused by negligence, misconduct, unauthorised work or failure to exercise reasonable care. Customers must disclose known hazards and existing damage. UstaadBid is a marketplace and does not automatically assume financial responsibility for damage caused by independent technicians.',
    ],
  ];
  return (
    <div className="service-terms">
      <h4>
        Service terms for this booking{' '}
        <span className="muted small">(v{SERVICE_TERMS_VERSION})</span>
      </h4>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <label className="check">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span>
          {role === 'technician'
            ? 'I confirm these service terms and will follow the '
            : 'I have read and confirm these service terms, together with the '}
          <DocLinks
            types={
              role === 'technician'
                ? ['technician_agreement', 'cancellation', 'warranty']
                : ['terms', 'cancellation', 'warranty', 'refund_payment']
            }
          />
          .
        </span>
      </label>
    </div>
  );
}

export const serviceTermsBody = (checked) => ({
  serviceTermsAccepted: checked === true,
  serviceTermsVersion: SERVICE_TERMS_VERSION,
});

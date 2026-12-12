// Report types (mirror backend/src/config/legal.js). `roles` limits who can file it; omitted = both sides.
export const DISPUTE_TYPES = [
  {
    id: 'property_damage',
    label: 'Property damage',
    hint: 'Something in the home was damaged during the job.',
  },
  {
    id: 'poor_workmanship',
    label: 'Poor workmanship',
    hint: 'The repair is faulty or not done properly.',
    roles: ['customer'],
  },
  {
    id: 'unauthorized_charges',
    label: 'Unauthorised additional charges',
    hint: 'Charged for work or amounts that were not agreed.',
    roles: ['customer'],
  },
  {
    id: 'technician_misconduct',
    label: 'Technician misconduct',
    hint: 'Unprofessional, abusive or dishonest behaviour.',
    roles: ['customer'],
  },
  {
    id: 'customer_misconduct',
    label: 'Customer misconduct',
    hint: 'Unprofessional, abusive or unsafe behaviour.',
    roles: ['technician'],
  },
  { id: 'safety_incident', label: 'Safety incident', hint: 'Someone was hurt or put at risk.' },
  {
    id: 'warranty_dispute',
    label: 'Warranty dispute',
    hint: 'Disagreement about a warranty or warranty claim.',
  },
  { id: 'other', label: 'Something else', hint: 'Anything that does not fit the options above.' },
];

export const disputeLabel = (id) => DISPUTE_TYPES.find((t) => t.id === id)?.label || 'Other';

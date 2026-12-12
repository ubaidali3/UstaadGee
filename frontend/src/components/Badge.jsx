import React from 'react';

const TONES = {
  open: ['Open', 'ok'],
  assigned: ['Assigned', 'info'],
  cancelled: ['Cancelled', 'mute'],
  completed: ['Completed', 'ok'],
  pending: ['Pending', 'warn'],
  accepted: ['Accepted', 'ok'],
  closed: ['Not selected', 'mute'],
  withdrawn: ['Withdrawn', 'mute'],
  requested: ['Awaiting technician', 'warn'],
  confirmed: ['Confirmed', 'info'],
  declined: ['Declined', 'bad'],
  in_progress: ['In progress', 'info'],
  awaiting_confirmation: ['Awaiting confirmation', 'warn'],
  approved: ['Verified', 'ok'],
  rejected: ['Rejected', 'bad'],
  active: ['Active', 'ok'],
  expired: ['Expired', 'mute'],
  void: ['Void', 'bad'],
  submitted: ['Submitted', 'warn'],
  reviewing: ['Under review', 'info'],
  revisit_scheduled: ['Revisit scheduled', 'info'],
  resolved: ['Resolved', 'ok'],
  escalated: ['Escalated', 'bad'],
  dismissed: ['Dismissed', 'mute'],
  under_review: ['Under review', 'info'],
};

export const Badge = ({ status, children, tone }) => {
  const [label, t] = TONES[status] || [status, 'mute'];
  return <span className={`badge badge-${tone || t}`}>{children || label}</span>;
};

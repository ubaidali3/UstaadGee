import React from 'react';
import { Check } from 'lucide-react';

const STEPS = [
  ['requested', 'Requested'],
  ['confirmed', 'Confirmed'],
  ['in_progress', 'In progress'],
  ['awaiting_confirmation', 'Review'],
  ['completed', 'Done'],
];

export const Stepper = ({ status }) => {
  const idx = STEPS.findIndex(([s]) => s === status);
  return (
    <ol className="stepper" aria-label="Booking progress">
      {STEPS.map(([s, l], i) => (
        <li key={s} className={i < idx ? 'done' : i === idx ? 'now' : ''}>
          <span>{i < idx ? <Check size={13} /> : i + 1}</span>
          {l}
        </li>
      ))}
    </ol>
  );
};

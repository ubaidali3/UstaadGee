import * as Icons from 'lucide-react';
import React, { useState } from 'react';

export function Stars({ value = 0, count, size = 16 }) {
  if (!value && !count) return <span className="muted small">No reviews yet</span>;
  return (
    <span className="stars" aria-label={`${value} out of 5 stars`}>
      <Icons.Star size={size} fill="currentColor" aria-hidden="true" />
      <b>{value}</b>
      {count != null && <span className="muted">({count})</span>}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div
      className="star-input"
      role="radiogroup"
      aria-label="Rating"
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={(hover || value) >= n ? 'on' : ''}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
        >
          <Icons.Star size={30} fill={(hover || value) >= n ? 'currentColor' : 'none'} />
        </button>
      ))}
    </div>
  );
}

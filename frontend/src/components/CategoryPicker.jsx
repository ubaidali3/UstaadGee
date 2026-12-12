import React from 'react';
import { CATEGORIES } from '../lib/categories.js';
import { Icon } from './Icon.jsx';

export const CategoryPicker = ({ value, onChange }) => (
  <div className="cat-pick" role="radiogroup" aria-label="Category">
    {CATEGORIES.map((c) => (
      <button
        type="button"
        key={c.id}
        role="radio"
        aria-checked={value === c.id}
        className={value === c.id ? 'on' : ''}
        onClick={() => onChange(c.id)}
      >
        <Icon name={c.icon} size={20} />
        <span>{c.name}</span>
      </button>
    ))}
  </div>
);

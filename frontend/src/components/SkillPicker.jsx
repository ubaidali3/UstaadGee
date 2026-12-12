import React from 'react';
import { CATEGORIES } from '../lib/categories.js';
import { Icon } from './Icon.jsx';

/** Single-choice skill picker (technician registration). */
export function SkillPicker({ value, onChange, error }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <span className="field-label">Select Your Professional Skill</span>
      <div className="cat-pick skill-pick" role="radiogroup" aria-label="Professional skill">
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
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
      <p className="skill-note">
        <b>You can only receive jobs in the skill you select.</b> You will see and bid on requests
        from this category only. Changing it later needs admin approval.
      </p>
    </div>
  );
}

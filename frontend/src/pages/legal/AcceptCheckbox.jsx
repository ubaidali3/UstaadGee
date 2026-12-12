import React from 'react';
import { REQUIRED_BY_ROLE } from '../../legal/legalContent.js';
import { DocLinks } from './DocLinks.jsx';

/** The required checkbox used on registration and the re-acceptance dialog. */
export function AcceptCheckbox({ role, checked, onChange, error }) {
  return (
    <div className={`accept ${error ? 'has-error' : ''}`}>
      <label className="check">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={error ? 'accept-err' : undefined}
          required
        />
        <span>
          I agree to the <DocLinks types={REQUIRED_BY_ROLE[role]} />.
        </span>
      </label>
      {error && (
        <p id="accept-err" className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

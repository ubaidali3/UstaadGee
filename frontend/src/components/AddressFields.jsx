import React from 'react';
import { PROVINCES } from '../lib/address.js';
import { Field } from './Field.jsx';

/** Structured address form used on registration and in the profile. `errors` comes from validateAddress(). */
export function AddressFields({ value, onChange, errors = {}, idPrefix = 'addr' }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  const f = (k, label, props = {}) => (
    <Field label={label} error={errors[k]} hint={props.hint}>
      <input
        id={`${idPrefix}-${k}`}
        value={value[k]}
        onChange={set(k)}
        aria-invalid={!!errors[k]}
        {...props.input}
      />
    </Field>
  );
  return (
    <fieldset className="address-fields">
      <legend>Your address</legend>
      <div className="row2">
        {f('country', 'Country', {
          input: { autoComplete: 'country-name', placeholder: 'e.g. Pakistan' },
        })}
        <Field label="Province / State" error={errors.province}>
          <input
            list={`${idPrefix}-provinces`}
            value={value.province}
            onChange={set('province')}
            autoComplete="address-level1"
            placeholder="e.g. Punjab"
            aria-invalid={!!errors.province}
          />
          <datalist id={`${idPrefix}-provinces`}>
            {PROVINCES.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Field>
      </div>
      <div className="row2">
        {f('city', 'City', {
          input: { autoComplete: 'address-level2', placeholder: 'e.g. Lahore' },
        })}
        {f('area', 'Area / Locality', { input: { placeholder: 'e.g. Gulberg III' } })}
      </div>
      {f('street', 'Street / Road name', {
        input: { autoComplete: 'address-line1', placeholder: 'e.g. Main Boulevard' },
      })}
      <div className="row2">
        {f('houseNumber', 'House / Building number', { input: { placeholder: 'e.g. 12-B' } })}
        {f('postalCode', 'Postal code (optional)', {
          input: { autoComplete: 'postal-code', placeholder: 'e.g. 54000', inputMode: 'text' },
        })}
      </div>
      {f('landmark', 'Nearby landmark', {
        hint: 'Helps the technician find you, e.g. Near Packages Mall.',
        input: { placeholder: 'e.g. Near Packages Mall' },
      })}
      <p className="muted small">
        Technicians only see your city and area until they accept your booking. Your full address is
        shared only after that.
      </p>
    </fieldset>
  );
}

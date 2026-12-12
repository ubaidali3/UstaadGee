import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import { CATEGORIES, api, errorText, isCompleteAddress } from '../../lib.js';
import { CategoryPicker } from '../../components/CategoryPicker.jsx';
import { Button, Field, ImageUploader, PageHeader } from '../../ui.jsx';

export function PostRequest() {
  const { toast, user } = useApp();
  const navigate = useNavigate();
  const [f, setF] = useState({
    category: 'ac_repair',
    subtype: '',
    title: '',
    description: '',
    city: user.address?.city || user.city || '',
    area: user.address?.area || user.area || '',
  });
  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/requests', { ...f, subtype: f.subtype || undefined, images });
      toast.success('Your repair is live. Technicians can now send bids.');
      navigate('/dashboard');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="container page">
      <PageHeader
        title="Post a repair"
        text="The more detail you give, the better the offers you'll get."
      />
      <div className="split">
        <form className="card form" onSubmit={submit}>
          <div className="field">
            <span className="field-label">What kind of repair?</span>
            <CategoryPicker
              value={f.category}
              onChange={(category) => setF({ ...f, category, subtype: '' })}
            />
          </div>
          <Field
            label="What exactly needs fixing?"
            hint="Optional. Helps the right technician find your job."
          >
            <select value={f.subtype} onChange={set('subtype')}>
              <option value="">Not sure / something else</option>
              {CATEGORIES.find((c) => c.id === f.category).subtypes.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Short title" hint="e.g. Split AC is leaking water">
            <input required minLength={5} maxLength={150} value={f.title} onChange={set('title')} />
          </Field>
          <Field
            label="What's going wrong?"
            hint={`${f.description.length}/3000. Minimum 15 characters.`}
          >
            <textarea
              required
              minLength={15}
              maxLength={3000}
              rows={5}
              value={f.description}
              onChange={set('description')}
              placeholder="When did it start? Any noise, smell or error code? Brand and age help too."
            />
          </Field>
          <div className="row2">
            <Field label="City">
              <input
                required
                minLength={2}
                value={f.city}
                onChange={set('city')}
                autoComplete="address-level2"
              />
            </Field>
            <Field label="Area / Locality">
              <input required minLength={2} value={f.area} onChange={set('area')} />
            </Field>
          </div>
          {!isCompleteAddress(user.address) && (
            <p className="notice notice-warn">
              Your profile has no full address yet. <Link to="/profile">Add it</Link> so your
              technician can find you once they accept your booking.
            </p>
          )}
          <ImageUploader urls={images} onChange={setImages} max={5} label="Photos (optional)" />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <Button loading={busy} className="block">
            Publish repair
          </Button>
        </form>
        <aside className="side-sticky">
          <div className="card tips">
            <h3>Tips for good offers</h3>
            <ul>
              <li>Add a clear photo of the faulty part.</li>
              <li>Mention the brand and model if you know them.</li>
              <li>Be specific about your area so nearby technicians respond.</li>
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}

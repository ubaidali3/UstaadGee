import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import { CATEGORIES, api, categoryLabel, errorText, useData } from '../../lib.js';
import { ServiceTermsConfirm, serviceTermsBody } from '../legal/ServiceTermsConfirm.jsx';
import { Avatar, Button, Field, PageHeader, Stars } from '../../ui.jsx';

export function DirectBooking() {
  const { id } = useParams();
  const { toast } = useApp();
  const navigate = useNavigate();
  const tech = useData(`/technicians/${id}`, { pick: (r) => r.data.item });
  const { user } = useApp();
  const [f, setF] = useState({
    subtype: '',
    description: '',
    city: user.address?.city || user.city || '',
    area: user.address?.area || user.area || '',
    preferredAt: '',
  });
  const category = tech.data?.primarySkill || '';
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const minDt = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/bookings/direct', {
        ...f,
        subtype: f.subtype || undefined,
        category,
        technicianId: id,
        preferredAt: new Date(f.preferredAt).toISOString(),
        ...serviceTermsBody(terms),
      });
      toast.success("Request sent. You'll be notified when the technician replies.");
      navigate('/bookings');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="container page">
      <PageHeader
        title="Request a technician"
        text="The technician will review your request and confirm the price when they accept."
      />
      <div className="split">
        <form className="card form" onSubmit={submit}>
          <div className="field">
            <span className="field-label">Service</span>
            {category ? (
              <p className="chip">{categoryLabel(category)}</p>
            ) : (
              <p className="muted">
                {tech.loading
                  ? 'Loading…'
                  : 'This technician has not set a service category yet, so they cannot be booked.'}
              </p>
            )}
          </div>
          {category && (
            <Field label="What exactly needs fixing?">
              <select value={f.subtype} onChange={set('subtype')}>
                <option value="">Not sure / something else</option>
                {CATEGORIES.find((c) => c.id === category).subtypes.map(([sid, label]) => (
                  <option key={sid} value={sid}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Describe the problem">
            <textarea
              required
              minLength={15}
              rows={4}
              value={f.description}
              onChange={set('description')}
            />
          </Field>
          <div className="row2">
            <Field label="City">
              <input required value={f.city} onChange={set('city')} />
            </Field>
            <Field label="Area">
              <input required value={f.area} onChange={set('area')} />
            </Field>
          </div>
          <Field label="Preferred visit time">
            <input
              required
              type="datetime-local"
              min={minDt}
              value={f.preferredAt}
              onChange={set('preferredAt')}
            />
          </Field>
          <ServiceTermsConfirm
            role="customer"
            category={category}
            description={f.description}
            priceNote="The technician quotes a price when they accept. It will appear on your booking, and you can cancel before work starts if you do not agree."
            warrantyNote="Set by the technician when they accept"
            checked={terms}
            onChange={setTerms}
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <Button loading={busy} className="block" disabled={!terms || !category}>
            Send request
          </Button>
        </form>
        <aside className="side-sticky">
          {tech.data && (
            <Link to={`/technicians/${id}`} className="card tech-mini lift">
              <Avatar name={tech.data.name} url={tech.data.avatarUrl} size={56} />
              <div>
                <h3>{tech.data.name}</h3>
                <Stars value={tech.data.rating} count={tech.data.reviewCount} />
                <p className="muted small">{categoryLabel(tech.data.primarySkill)}</p>
              </div>
            </Link>
          )}
        </aside>
      </div>
    </main>
  );
}

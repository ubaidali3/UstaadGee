import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import {
  api,
  categoryLabel,
  categoryOf,
  emptyAddress,
  errorText,
  formatAddress,
  isCompleteAddress,
  useData,
  validateAddress,
} from '../../lib.js';
import { AddressFields } from '../../components/AddressFields.jsx';
import { MyLegalRecord } from '../legal/MyLegalRecord.jsx';
import { SkillChangeModal } from './SkillChangeModal.jsx';
import { Avatar, Badge, Button, Field, ImageUploader, PageHeader } from '../../ui.jsx';

export function Profile() {
  const { user, setUser, toast } = useApp();
  const isTech = user.role === 'technician';
  const hasAddr = isCompleteAddress(user.address);
  const [f, setF] = useState({
    name: user.name || '',
    avatarUrl: user.avatarUrl || '',
    portfolioImages: user.portfolioImages || [],
  });
  const [address, setAddress] = useState({
    ...emptyAddress(),
    ...(user.address || {}),
    city: user.address?.city || user.city || '',
    area: user.address?.area || user.area || '',
  });
  const [errs, setErrs] = useState({});
  const [subtypes, setSubtypes] = useState(user.subtypes || []);
  const [busy, setBusy] = useState(false);
  const [skillOpen, setSkillOpen] = useState(false);
  const mine = useData('/skill-change-requests/mine', { skip: !isTech });
  const pending = (mine.data?.items || []).find((x) => x.status === 'pending');
  const lastDecided = (mine.data?.items || []).find((x) => x.status !== 'pending');
  const approved = user.skillStatus === 'approved' && user.primarySkill;
  const cat = approved ? categoryOf(user.primarySkill) : null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    const v = validateAddress(address);
    setErrs(v);
    if (Object.keys(v).length) {
      toast.error('Please complete the highlighted address fields.');
      return;
    }
    setBusy(true);
    try {
      const d = { name: f.name, avatarUrl: f.avatarUrl, address };
      if (isTech) {
        d.portfolioImages = f.portfolioImages;
        if (approved) d.subtypes = subtypes;
      }
      const r = await api.patch('/profile', d);
      setUser({ ...user, ...r.data.user });
      toast.success('Profile saved.');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="container page narrow">
      <PageHeader title="Profile and security" />
      <div className="card profile-summary">
        <Avatar name={user.name} url={f.avatarUrl} size={64} />
        <div>
          <h3>{user.name}</h3>
          <p className="muted">{user.email}</p>
        </div>
        <span className="badge badge-info">{user.role}</span>
        {isTech && <Badge status={user.verification} />}
      </div>
      {isTech && (
        <section className="card" aria-labelledby="spec-h">
          <h3 id="spec-h">Your specialization</h3>
          {approved ? (
            <>
              <p>
                <b>{cat?.name || categoryLabel(user.primarySkill)}</b>
              </p>
              <p className="muted small">
                You only see, bid on and receive jobs in this category. To work in a different
                category, send a change request — an admin must approve it.
              </p>
            </>
          ) : (
            <p className="notice-info">
              You have not chosen a specialization yet. Choose one to start seeing jobs, bidding and
              appearing in the technician list. An admin reviews your choice.
            </p>
          )}
          {pending ? (
            <p className="small">
              <span className="badge badge-warn">Pending</span> Request for{' '}
              <b>{categoryLabel(pending.toSkill)}</b> is waiting for admin review.
            </p>
          ) : (
            <Button variant="secondary" onClick={() => setSkillOpen(true)}>
              {approved ? 'Request a change' : 'Choose your skill'}
            </Button>
          )}
          {!pending && lastDecided && (
            <p className="small muted">
              Last request ({categoryLabel(lastDecided.toSkill)}): {lastDecided.status}
              {lastDecided.adminNote ? ` — ${lastDecided.adminNote}` : ''}
            </p>
          )}
        </section>
      )}
      <form className="card form" onSubmit={save}>
        <h3>Your details</h3>
        <ImageUploader
          urls={f.avatarUrl ? [f.avatarUrl] : []}
          max={1}
          label="Profile photo"
          onChange={(u) => setF({ ...f, avatarUrl: u[0] || '' })}
        />
        <Field label="Full name">
          <input required minLength={2} value={f.name} onChange={set('name')} />
        </Field>
        {!hasAddr && (
          <p className="notice-info">
            Please complete your address. It is required to post requests and to be booked.
          </p>
        )}
        <AddressFields value={address} onChange={setAddress} errors={errs} idPrefix="prof" />
        {hasAddr && (
          <p className="muted small address-line">Saved address: {formatAddress(user.address)}</p>
        )}
        {isTech && approved && cat && (
          <Field
            label="Services you offer"
            hint={`Optional. Specific services within ${cat.name}.`}
          >
            <div className="chips">
              {cat.subtypes.map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  className={subtypes.includes(id) ? 'on' : ''}
                  aria-pressed={subtypes.includes(id)}
                  onClick={() =>
                    setSubtypes(
                      subtypes.includes(id) ? subtypes.filter((x) => x !== id) : [...subtypes, id]
                    )
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>
        )}
        {isTech && (
          <ImageUploader
            urls={f.portfolioImages}
            max={12}
            label="Work photos"
            onChange={(u) => setF({ ...f, portfolioImages: u })}
          />
        )}
        <Button loading={busy}>Save changes</Button>
      </form>
      <SkillChangeModal
        open={skillOpen}
        onClose={() => setSkillOpen(false)}
        current={approved ? user.primarySkill : null}
        onDone={() => {
          setSkillOpen(false);
          mine.reload();
        }}
      />
      <MyLegalRecord />
      <section className="card">
        <h3>Sign-in security</h3>
        <p className="muted">
          Every sign-in needs your password and a 6-digit code sent to <b>{user.email}</b>. Codes
          expire after 5 minutes, and six wrong codes pause sign-in for 10 minutes.
        </p>
      </section>
    </main>
  );
}

import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import { acceptancePayload } from '../../legal/legalContent.js';
import { api, errorText, useData } from '../../lib.js';
import { AcceptCheckbox } from './AcceptCheckbox.jsx';
import { DocLinks } from './DocLinks.jsx';
import { Button, Modal } from '../../ui.jsx';

export function LegalReacceptBanner() {
  const { user, toast } = useApp();
  const eligible = !!user && ['customer', 'technician'].includes(user.role);
  const status = useData('/legal/my-status', { skip: !eligible });
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = status.data?.pending || [];
  if (!eligible || !status.data || status.data.compliant) return null;
  const first = !status.data.history.length;
  async function accept() {
    setBusy(true);
    setError('');
    try {
      await api.post('/legal/accept', { acceptedDocuments: acceptancePayload(user.role) });
      toast.success('Thank you. Your agreement has been recorded.');
      setOpen(false);
      status.reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="legal-banner" role="region" aria-label="Legal documents">
        <div className="container legal-banner-in">
          <p>
            <b>{first ? 'Please review our terms.' : "We've updated our terms."}</b> Review and
            accept the <DocLinks types={pending} /> to keep using UstaadBid without interruption.
          </p>
          <Button
            className="btn-sm"
            onClick={() => {
              setChecked(false);
              setError('');
              setOpen(true);
            }}
          >
            Review and accept
          </Button>
        </div>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Accept the latest terms"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Not now
            </Button>
            <Button loading={busy} disabled={!checked} onClick={accept}>
              Accept and continue
            </Button>
          </>
        }
      >
        <p className="muted">
          These documents apply to your {user.role} account. Open each one to read it. Your
          acceptance is recorded with the version and the date.
        </p>
        <AcceptCheckbox role={user.role} checked={checked} onChange={setChecked} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </Modal>
    </>
  );
}

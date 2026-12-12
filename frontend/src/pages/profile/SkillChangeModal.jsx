import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import { api, errorText } from '../../lib.js';
import { SkillPicker } from '../../components/SkillPicker.jsx';
import { Button, Field, Modal } from '../../ui.jsx';

export function SkillChangeModal({ open, onClose, current, onDone }) {
  const { toast } = useApp();
  const [skill, setSkill] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (!skill) return toast.error('Choose a category first.');
    setBusy(true);
    try {
      await api.post('/skill-change-requests', { requestedSkill: skill, reason });
      toast.success('Request sent to admin.');
      setSkill('');
      setReason('');
      onDone();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={current ? 'Request a specialization change' : 'Choose your specialization'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={submit}>
            Send request
          </Button>
        </>
      }
    >
      <SkillPicker value={skill} onChange={setSkill} />
      <Field label="Reason (optional)">
        <textarea
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </Modal>
  );
}

import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import { api, categoryLabel, errorText, fmtDateTime, useData } from '../../lib.js';
import { Async, Button, Empty } from '../../ui.jsx';

/* Admin: technician skill-change requests (approve / reject). */
export function AdminSkillRequests({ onChanged }) {
  const { toast } = useApp();
  const q = useData('/admin/skill-requests?status=pending');
  const [note, setNote] = useState({});
  async function decide(x, decision) {
    try {
      await api.patch(`/admin/skill-requests/${x._id}`, { decision, note: note[x._id] || '' });
      toast.success(decision === 'approved' ? 'Specialization updated.' : 'Request rejected.');
      q.reload();
      onChanged?.();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  return (
    <Async
      q={{ ...q, data: q.data?.items }}
      rows={3}
      empty={<Empty icon="Wrench" title="No pending skill requests" />}
    >
      {(items) => (
        <div className="stack">
          {items.map((x) => (
            <article className="card admin-row" key={x._id}>
              <div className="grow">
                <h3>{x.technician?.name || 'Technician'}</h3>
                <p className="muted small">
                  {x.technician?.email} · requested {fmtDateTime(x.createdAt)}
                </p>
                <p className="small">
                  <b>{x.fromSkill ? categoryLabel(x.fromSkill) : 'No skill yet'}</b> →{' '}
                  <b>{categoryLabel(x.toSkill)}</b>
                </p>
                {x.reason && <p className="small muted">Reason: {x.reason}</p>}
                <input
                  className="input"
                  maxLength={500}
                  placeholder="Note to technician (optional)"
                  aria-label="Admin note"
                  value={note[x._id] || ''}
                  onChange={(e) => setNote({ ...note, [x._id]: e.target.value })}
                />
              </div>
              <div className="card-actions">
                <Button className="btn-sm" onClick={() => decide(x, 'approved')}>
                  Approve
                </Button>
                <Button
                  variant="secondary"
                  className="btn-sm"
                  onClick={() => decide(x, 'rejected')}
                >
                  Reject
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </Async>
  );
}

import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import { api, disputeLabel, errorText, fmtDateTime, money, timeAgo, useData } from '../../lib.js';
import { Async, Badge, Button, Empty, Field, Modal, PhotoGrid } from '../../ui.jsx';

export function AdminDisputes({ onChanged }) {
  const { toast } = useApp();
  const res = useData('/admin/disputes');
  const [filter, setFilter] = useState('active');
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState('');
  const [out, setOut] = useState({ status: 'resolved', resolution: '' });
  const [busy, setBusy] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const ctx = useData(`/admin/disputes/${open?._id}/context`, { skip: !open || !showChat });
  const all = res.data?.items || [];
  const list = all.filter((d) =>
    filter === 'all'
      ? true
      : filter === 'active'
        ? ['open', 'under_review'].includes(d.status)
        : d.status === filter
  );
  const current = all.find((d) => d._id === open?._id) || open;
  function start(d) {
    setOpen(d);
    setNote('');
    setShowChat(false);
    setOut({ status: 'resolved', resolution: d.resolution || '' });
  }
  async function act(fn, ok) {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      res.reload();
      onChanged?.();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const addNote = () =>
    act(async () => {
      await api.post(`/admin/disputes/${open._id}/notes`, { note });
      setNote('');
    }, 'Note added.');
  const save = () =>
    act(async () => {
      await api.patch(`/admin/disputes/${open._id}`, out);
      if (out.status !== 'under_review' && out.status !== 'open') setOpen(null);
    }, 'Report updated.');
  return (
    <>
      <div className="chips">
        {[
          ['active', 'Needs attention'],
          ['resolved', 'Resolved'],
          ['dismissed', 'Dismissed'],
          ['all', 'All'],
        ].map(([v, l]) => (
          <button key={v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>
            {l}
          </button>
        ))}
      </div>
      <Async
        q={{ ...res, data: res.data ? list : null }}
        rows={2}
        empty={
          <Empty
            icon="Gavel"
            title="No reports here"
            text="Complaints, property damage reports and incidents appear here."
          />
        }
      >
        {(items) => (
          <div className="stack">
            {items.map((d) => (
              <article className="card" key={d._id}>
                <div className="job-top">
                  <Badge status={d.status} />
                  <span className="chip">{disputeLabel(d.type)}</span>
                  <span className="muted small">
                    {d.booking?.category} · by {d.createdBy?.name} ({d.createdBy?.role}) ·{' '}
                    {timeAgo(d.createdAt)}
                  </span>
                </div>
                <p className="small muted">
                  Customer: {d.booking?.customer?.name || '—'} · Technician:{' '}
                  {d.booking?.technician?.name || '—'}
                </p>
                <p className="prewrap">{d.reason}</p>
                {d.evidence?.length > 0 && <PhotoGrid urls={d.evidence} size="sm" />}
                {d.investigationNotes?.length > 0 && (
                  <p className="muted small">
                    {d.investigationNotes.length} investigation note
                    {d.investigationNotes.length > 1 ? 's' : ''}
                  </p>
                )}
                {d.resolution && <p className="muted small">Resolution: {d.resolution}</p>}
                <Button variant="secondary" className="btn-sm" onClick={() => start(d)}>
                  {['open', 'under_review'].includes(d.status) ? 'Investigate' : 'View'}
                </Button>
              </article>
            ))}
          </div>
        )}
      </Async>
      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        title={current ? `${disputeLabel(current.type)} report` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(null)}>
              Close
            </Button>
            <Button loading={busy} onClick={save}>
              Save outcome
            </Button>
          </>
        }
      >
        {current && (
          <>
            <p className="prewrap">{current.reason}</p>
            {current.evidence?.length > 0 && <PhotoGrid urls={current.evidence} />}
            <h4>Booking context</h4>
            {!showChat ? (
              <p className="muted small">
                Booking details and the booking chat are private. Opening them is recorded in the
                activity log.{' '}
                <button className="link-btn" onClick={() => setShowChat(true)}>
                  Open booking details and chat
                </button>
              </p>
            ) : (
              <Async q={{ ...ctx, data: ctx.data ? [ctx.data] : null }} rows={2} empty={null}>
                {([c]) =>
                  !c.booking ? (
                    <p className="muted">The booking no longer exists.</p>
                  ) : (
                    <div className="stack tight">
                      <p className="small">
                        {c.booking.category} · {c.booking.status} · {money(c.booking.price)} ·{' '}
                        {c.booking.warrantyDays || 0} days warranty
                        <br />
                        Location:{' '}
                        {[c.booking.area, c.booking.city].filter(Boolean).join(', ') || 'n/a'}
                        <br />
                        Customer: {c.booking.customer?.name} ({c.booking.customer?.email}) ·
                        Technician: {c.booking.technician?.name} ({c.booking.technician?.email})
                      </p>
                      <p className="small muted">
                        Service terms: customer{' '}
                        {c.booking.serviceTerms?.customerAcceptedAt
                          ? fmtDateTime(c.booking.serviceTerms.customerAcceptedAt)
                          : 'not recorded'}{' '}
                        · technician{' '}
                        {c.booking.serviceTerms?.technicianAcceptedAt
                          ? fmtDateTime(c.booking.serviceTerms.technicianAcceptedAt)
                          : 'not recorded'}
                      </p>
                      {c.warranty && (
                        <p className="small">
                          Warranty {c.warranty.number}: {c.warranty.coveredFault} (until{' '}
                          {fmtDateTime(c.warranty.expiresAt)})
                        </p>
                      )}
                      <div className="admin-chat">
                        {c.messages.length ? (
                          c.messages.map((m) => (
                            <p key={m._id} className="small">
                              <b>{m.from}</b>{' '}
                              <span className="muted">{fmtDateTime(m.createdAt)}</span>
                              <br />
                              {m.text}
                            </p>
                          ))
                        ) : (
                          <p className="muted small">No chat messages.</p>
                        )}
                      </div>
                    </div>
                  )
                }
              </Async>
            )}
            <h4>Investigation notes (admin only)</h4>
            {(current.investigationNotes || []).map((n) => (
              <p key={n._id} className="small admin-note">
                <b>{n.admin?.name || 'Admin'}</b> <span className="muted">{fmtDateTime(n.at)}</span>
                <br />
                {n.note}
              </p>
            ))}
            <Field label="Add a note">
              <textarea
                rows={2}
                maxLength={2000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <Button
              variant="secondary"
              className="btn-sm"
              loading={busy}
              disabled={note.trim().length < 3}
              onClick={addNote}
            >
              Add note
            </Button>
            <h4>Outcome</h4>
            <Field label="Status">
              <select
                value={out.status}
                onChange={(e) => setOut({ ...out, status: e.target.value })}
              >
                <option value="under_review">Under review</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </Field>
            <Field label="Resolution (shown to the person who filed the report)">
              <textarea
                rows={3}
                maxLength={1000}
                value={out.resolution}
                onChange={(e) => setOut({ ...out, resolution: e.target.value })}
              />
            </Field>
          </>
        )}
      </Modal>
    </>
  );
}

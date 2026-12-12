import { ChevronDown, MapPin, Pencil, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import { api, categoryLabel, errorText, timeAgo } from '../../lib.js';
import { BidList } from './BidList.jsx';
import { Badge, Button, Field, Modal, PhotoGrid } from '../../ui.jsx';

export function RequestCard({ r, reload }) {
  const { toast, confirm } = useApp();
  const [open, setOpen] = useState(r.status === 'open');
  const [edit, setEdit] = useState(null);
  async function cancel() {
    if (
      !(await confirm({
        title: 'Cancel this request?',
        message: 'Technicians will no longer see it and existing bids will be dropped.',
        confirmLabel: 'Cancel request',
        cancelLabel: 'Keep request',
        tone: 'danger',
      }))
    )
      return;
    try {
      await api.delete(`/requests/${r._id}`);
      toast.success('Request cancelled.');
      reload();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  async function saveTitle() {
    try {
      await api.patch(`/requests/${r._id}`, { title: edit });
      setEdit(null);
      toast.success('Title updated.');
      reload();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  return (
    <article className="card request">
      <div className="request-head">
        <div>
          <div className="job-top">
            <Badge status={r.status} />
            <span className="muted small">
              {categoryLabel(r.category)} · {timeAgo(r.createdAt)}
            </span>
          </div>
          <h3>{r.title}</h3>
          <p className="meta">
            <MapPin size={15} /> {r.area}, {r.city}
          </p>
        </div>
        <div className="request-actions">
          {r.status === 'open' && (
            <>
              <button className="icon-btn" aria-label="Edit title" onClick={() => setEdit(r.title)}>
                <Pencil size={17} />
              </button>
              <button className="icon-btn danger" aria-label="Cancel request" onClick={cancel}>
                <Trash2 size={17} />
              </button>
            </>
          )}
          {r.status !== 'cancelled' && (
            <button
              className={`icon-btn ${open ? 'flip' : ''}`}
              aria-label={open ? 'Hide bids' : 'Show bids'}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <ChevronDown size={20} />
            </button>
          )}
        </div>
      </div>
      {r.images?.length > 0 && <PhotoGrid urls={r.images} size="sm" />}
      {open && r.status !== 'cancelled' && (
        <div className="request-bids">
          <h4>Offers</h4>
          <BidList request={r} onChanged={reload} />
        </div>
      )}
      <Modal
        open={edit !== null}
        onClose={() => setEdit(null)}
        title="Edit title"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button disabled={!edit || edit.trim().length < 5} onClick={saveTitle}>
              Save
            </Button>
          </>
        }
      >
        <Field label="Title">
          <input value={edit || ''} onChange={(e) => setEdit(e.target.value)} maxLength={150} />
        </Field>
      </Modal>
    </article>
  );
}

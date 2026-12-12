import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import { api, errorText, money, useData } from '../../lib.js';
import { ServiceTermsConfirm, serviceTermsBody } from '../legal/ServiceTermsConfirm.jsx';
import { Async, Avatar, Badge, Button, Modal } from '../../ui.jsx';

export function BidList({ request, onChanged }) {
  const { toast } = useApp();
  const res = useData(`/requests/${request._id}/bids`);
  const [busy, setBusy] = useState('');
  const [pick, setPick] = useState(null);
  const [terms, setTerms] = useState(false);
  const bids = (res.data?.items || []).filter((b) => b.status !== 'withdrawn');
  const lowest = Math.min(...bids.filter((b) => b.status === 'pending').map((b) => b.price));
  const accept = (b) => {
    setTerms(false);
    setPick(b);
  };
  async function confirmAccept() {
    const b = pick;
    setBusy(b._id);
    try {
      await api.post(`/bids/${b._id}/accept`, serviceTermsBody(terms));
      toast.success('Bid accepted. Your booking is confirmed.');
      setPick(null);
      onChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy('');
    }
  }
  return (
    <Async
      q={{ ...res, data: bids }}
      rows={1}
      empty={
        <p className="muted small bids-empty">
          No bids yet. Most requests get offers within a few hours.
        </p>
      }
    >
      {(list) => (
        <div className="bid-list">
          {list.map((b) => (
            <div className={`bid ${b.status === 'accepted' ? 'won' : ''}`} key={b._id}>
              <Avatar name={b.technician?.name} size={40} />
              <div className="bid-main">
                <b>{b.technician?.name || 'Technician'}</b>
                {b.price === lowest &&
                  b.status === 'pending' &&
                  list.filter((x) => x.status === 'pending').length > 1 && (
                    <span className="badge badge-warn">Lowest</span>
                  )}
                <p className="muted small">
                  {b.durationHours} hrs · {b.warrantyDays} days warranty
                </p>
                {b.message && <p className="small">{b.message}</p>}
              </div>
              <div className="bid-side">
                <strong>{money(b.price)}</strong>
                {request.status === 'open' && b.status === 'pending' ? (
                  <Button className="btn-sm" loading={busy === b._id} onClick={() => accept(b)}>
                    Accept
                  </Button>
                ) : (
                  <Badge status={b.status} />
                )}
              </div>
            </div>
          ))}
          <Modal
            open={!!pick}
            onClose={() => setPick(null)}
            title="Confirm booking"
            footer={
              <>
                <Button variant="ghost" onClick={() => setPick(null)}>
                  Not yet
                </Button>
                <Button loading={!!busy} disabled={!terms} onClick={confirmAccept}>
                  Accept bid
                </Button>
              </>
            }
          >
            <p className="muted">
              {pick?.technician?.name || 'This technician'} will be booked for {money(pick?.price)}.
              Other bids on this request will be closed.
            </p>
            {pick && (
              <ServiceTermsConfirm
                role="customer"
                category={request.category}
                description={request.description}
                price={pick.price}
                warrantyDays={pick.warrantyDays}
                checked={terms}
                onChange={setTerms}
              />
            )}
          </Modal>
        </div>
      )}
    </Async>
  );
}

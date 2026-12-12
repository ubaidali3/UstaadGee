import { ArrowLeft, Clock, MapPin, MessageSquare, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import {
  api,
  categoryLabel,
  categoryOf,
  errorText,
  money,
  subtypeLabel,
  timeAgo,
  useData,
} from '../../lib.js';
import { ServiceTermsConfirm, serviceTermsBody } from '../legal/ServiceTermsConfirm.jsx';
import { Async, Badge, Button, Empty, Field, Icon, PhotoGrid } from '../../ui.jsx';

export function JobDetail() {
  const { id } = useParams();
  const { user, toast } = useApp();
  const navigate = useNavigate();
  const job = useData(`/requests/${id}`, { pick: (r) => r.data.item });
  const isTech = user?.role === 'technician';
  const mine = useData(`/requests/${id}/my-bid`, {
    skip: !isTech,
    pick: (r) => r.data.item || false,
  });
  const [bid, setBid] = useState({ price: '', durationHours: '', warrantyDays: '30', message: '' });
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setBid({ ...bid, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post(`/requests/${id}/bids`, {
        price: Number(bid.price),
        durationHours: Number(bid.durationHours),
        warrantyDays: Number(bid.warrantyDays),
        message: bid.message,
        ...serviceTermsBody(terms),
      });
      toast.success('Bid sent. The customer has been notified.');
      mine.reload();
      job.reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  async function withdraw(b) {
    try {
      await api.delete(`/bids/${b._id}`);
      toast.success('Bid withdrawn.');
      mine.reload();
      job.reload();
    } catch (err) {
      toast.error(errorText(err));
    }
  }
  return (
    <main className="container page">
      <Link to="/jobs" className="back">
        <ArrowLeft size={16} /> All jobs
      </Link>
      <Async
        q={job}
        isEmpty={(d) => !d}
        rows={2}
        empty={
          <Empty
            icon="SearchX"
            title="Job not found"
            text="It may have been cancelled or removed."
            action={
              <Button as={Link} to="/jobs">
                Browse jobs
              </Button>
            }
          />
        }
      >
        {(j) => (
          <div className="split">
            <article className="card detail">
              <div className="job-top">
                <span className="chip">
                  <Icon name={categoryOf(j.category)?.icon} size={14} /> {categoryLabel(j.category)}
                </span>
                {j.subtype && <span className="tag">{subtypeLabel(j.category, j.subtype)}</span>}
                <Badge status={j.status} />
              </div>
              <h1>{j.title}</h1>
              <p className="meta-row">
                <span className="meta">
                  <MapPin size={16} /> {j.area}, {j.city}
                </span>
                <span className="meta">
                  <Clock size={16} /> Posted {timeAgo(j.createdAt)}
                </span>
                <span className="meta">
                  <MessageSquare size={16} /> {j.bidCount} {j.bidCount === 1 ? 'bid' : 'bids'}
                </span>
              </p>
              <p className="prewrap">{j.description}</p>
              <PhotoGrid urls={j.images} />
            </article>
            <aside className="side-sticky">
              {j.status !== 'open' ? (
                <div className="card">
                  <h3>This job is no longer taking bids</h3>
                  <p className="muted">
                    The customer has already chosen a technician or closed the request.
                  </p>
                </div>
              ) : !user ? (
                <div className="card">
                  <h3>Want to bid on this job?</h3>
                  <p className="muted">Sign in with a technician account to send your price.</p>
                  <Button as={Link} to="/login" state={{ from: `/jobs/${id}` }} className="block">
                    Sign in
                  </Button>
                </div>
              ) : !isTech ? (
                <div className="card">
                  <h3>Bidding is for technicians</h3>
                  <p className="muted">
                    {user.role === 'customer'
                      ? 'Technicians will send you offers on your own requests. You can manage them from your dashboard.'
                      : 'Admin accounts cannot bid.'}
                  </p>
                </div>
              ) : user.verification !== 'approved' ? (
                <div className="card notice-warn">
                  <h3>Verification pending</h3>
                  <p>
                    An admin must approve your technician profile before you can bid. Complete your
                    profile to speed this up.
                  </p>
                  <Button as={Link} to="/profile" variant="secondary">
                    Complete profile
                  </Button>
                </div>
              ) : mine.data ? (
                <div className="card">
                  <h3>Your bid</h3>
                  <Badge status={mine.data.status} />
                  <p className="big-price">{money(mine.data.price)}</p>
                  <p className="muted">
                    {mine.data.durationHours} hrs · {mine.data.warrantyDays} days warranty
                  </p>
                  {mine.data.message && <p className="prewrap">{mine.data.message}</p>}
                  {mine.data.status === 'pending' && (
                    <Button
                      variant="danger-ghost"
                      icon={<Trash2 size={16} />}
                      onClick={() => withdraw(mine.data)}
                    >
                      Withdraw bid
                    </Button>
                  )}
                </div>
              ) : (
                <form className="card" onSubmit={submit}>
                  <h3>Send your bid</h3>
                  <Field label="Your price (PKR)">
                    <input
                      required
                      type="number"
                      min="1"
                      inputMode="numeric"
                      value={bid.price}
                      onChange={set('price')}
                      placeholder="e.g. 1800"
                    />
                  </Field>
                  <div className="row2">
                    <Field label="Time needed (hours)">
                      <input
                        required
                        type="number"
                        min="1"
                        step="0.5"
                        value={bid.durationHours}
                        onChange={set('durationHours')}
                      />
                    </Field>
                    <Field label="Warranty (days)">
                      <input
                        required
                        type="number"
                        min="0"
                        value={bid.warrantyDays}
                        onChange={set('warrantyDays')}
                      />
                    </Field>
                  </div>
                  <Field label="Message to customer" hint={`${bid.message.length}/1000`}>
                    <textarea
                      maxLength={1000}
                      rows={4}
                      value={bid.message}
                      onChange={set('message')}
                      placeholder="Explain what you'll check and any parts you may need."
                    />
                  </Field>
                  <ServiceTermsConfirm
                    role="technician"
                    category={j.category}
                    description={j.description}
                    price={Number(bid.price) || null}
                    priceNote="Enter your price above"
                    warrantyDays={bid.warrantyDays === '' ? null : Number(bid.warrantyDays)}
                    checked={terms}
                    onChange={setTerms}
                  />
                  {error && (
                    <p className="form-error" role="alert">
                      {error}
                    </p>
                  )}
                  <Button className="block" loading={busy} disabled={!terms}>
                    Send bid
                  </Button>
                </form>
              )}
            </aside>
          </div>
        )}
      </Async>
    </main>
  );
}

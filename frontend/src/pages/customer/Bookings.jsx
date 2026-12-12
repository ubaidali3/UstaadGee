import { CalendarDays, MapPin, MessageSquare } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import {
  DISPUTE_TYPES,
  api,
  categoryLabel,
  disputeLabel,
  errorText,
  fmtDate,
  fmtDateTime,
  formatAddress,
  money,
  timeAgo,
  useData,
} from '../../lib.js';
import { Stepper } from './BookingStepper.jsx';
import { ServiceTermsConfirm, serviceTermsBody } from '../legal/ServiceTermsConfirm.jsx';
import {
  Async,
  Avatar,
  Badge,
  Button,
  Empty,
  Field,
  ImageUploader,
  Modal,
  PageHeader,
  PhotoGrid,
  StarInput,
  Tabs,
} from '../../ui.jsx';

export function Bookings() {
  const { user, toast, confirm } = useApp();
  const navigate = useNavigate();
  const res = useData('/bookings/mine');
  const reports = useData('/disputes/mine');
  const [tab, setTab] = useState('active');
  const [modal, setModal] = useState(null); // {type, b}
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState('');
  const isTech = user.role === 'technician';
  const items = res.data?.items || [];
  const groups = {
    active: items.filter((b) =>
      ['requested', 'confirmed', 'in_progress', 'awaiting_confirmation'].includes(b.status)
    ),
    completed: items.filter((b) => b.status === 'completed'),
    closed: items.filter((b) => ['declined', 'cancelled'].includes(b.status)),
  };
  const shown = tab === 'all' ? items : groups[tab] || [];
  const open = (type, b, init = {}) => {
    setForm(init);
    setModal({ type, b });
  };
  const close = () => setModal(null);

  async function run(key, fn, ok) {
    setBusy(key);
    try {
      await fn();
      if (ok) toast.success(ok);
      close();
      res.reload();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy('');
    }
  }
  const status = (b, s, ok) =>
    run(b._id + s, () => api.patch(`/bookings/${b._id}/status`, { status: s }), ok);
  async function chat(b) {
    try {
      const id =
        b.conversationId || (await api.post(`/bookings/${b._id}/conversation`)).data.item._id;
      navigate(`/messages?c=${id}`);
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  async function cancel(b) {
    if (
      await confirm({
        title: 'Cancel this booking?',
        message: "The other person will be notified. This can't be undone.",
        confirmLabel: 'Cancel booking',
        cancelLabel: 'Keep booking',
        tone: 'danger',
      })
    )
      run(b._id + 'c', () => api.patch(`/bookings/${b._id}/cancel`), 'Booking cancelled.');
  }
  const Foot = ({ label, onGo, ok = true }) => (
    <>
      <Button variant="ghost" onClick={close}>
        Cancel
      </Button>
      <Button loading={!!busy} disabled={!ok} onClick={onGo}>
        {label}
      </Button>
    </>
  );

  return (
    <main className="container page">
      <PageHeader title="Bookings" text="Track every repair from request to payment." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'active', label: 'Active', count: groups.active.length },
          { id: 'completed', label: 'Completed', count: groups.completed.length },
          { id: 'closed', label: 'Cancelled', count: groups.closed.length },
          { id: 'all', label: 'All' },
          { id: 'reports', label: 'My reports', count: reports.data?.items?.length || undefined },
        ]}
      />
      {tab === 'reports' ? (
        <Async
          q={{ ...reports, data: reports.data?.items }}
          rows={2}
          empty={
            <Empty
              icon="ClipboardList"
              title="No reports"
              text="Use “Report a problem” on a booking if something goes wrong. Your reports and their outcomes appear here."
            />
          }
        >
          {(list) => (
            <div className="stack">
              {list.map((d) => (
                <article className="card" key={d._id}>
                  <div className="job-top">
                    <Badge status={d.status} />
                    <span className="chip">{disputeLabel(d.type)}</span>
                    <span className="muted small">
                      {categoryLabel(d.booking?.category)} · {timeAgo(d.createdAt)}
                    </span>
                  </div>
                  <p className="prewrap">{d.reason}</p>
                  {d.evidence?.length > 0 && <PhotoGrid urls={d.evidence} size="sm" />}
                  {d.resolution && (
                    <p className="small">
                      <b>Outcome:</b> {d.resolution}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </Async>
      ) : (
        <Async
          q={{ ...res, data: res.data ? shown : null }}
          rows={3}
          empty={
            <Empty
              icon="CalendarDays"
              title="Nothing here yet"
              text={
                isTech
                  ? 'Accepted bids and direct requests appear here.'
                  : 'Post a repair or book a technician to get started.'
              }
              action={
                !isTech && (
                  <Button as={Link} to="/technicians">
                    Find a technician
                  </Button>
                )
              }
            />
          }
        >
          {(list) => (
            <div className="stack">
              {list.map((b) => {
                const other = isTech ? b.customer : b.technician;
                const live = [
                  'confirmed',
                  'in_progress',
                  'awaiting_confirmation',
                  'completed',
                ].includes(b.status);
                return (
                  <article className="card booking" key={b._id}>
                    <div className="booking-head">
                      <Avatar name={other?.name} size={46} />
                      <div className="booking-title">
                        <h3>{categoryLabel(b.category)}</h3>
                        <p className="muted small">
                          {isTech ? 'Customer' : 'Technician'}: <b>{other?.name || '—'}</b>
                        </p>
                      </div>
                      <Badge status={b.status} />
                    </div>
                    {[
                      'requested',
                      'confirmed',
                      'in_progress',
                      'awaiting_confirmation',
                      'completed',
                    ].includes(b.status) && <Stepper status={b.status} />}
                    <p className="prewrap">{b.description}</p>
                    <p className="meta-row">
                      <span className="meta">
                        <MapPin size={15} /> {b.area}, {b.city}
                      </span>
                      <span className="meta">
                        <CalendarDays size={15} />{' '}
                        {b.preferredAt ? fmtDateTime(b.preferredAt) : 'Time to be agreed'}
                      </span>
                      <span className="meta price">
                        <b>{money(b.price)}</b>
                        {b.warrantyDays ? ` · ${b.warrantyDays}d warranty` : ''}
                      </span>
                    </p>
                    {b.serviceAddress?.street ? (
                      <p className="meta address-line">
                        <MapPin size={15} />{' '}
                        <span>
                          <b>{isTech ? 'Customer address' : 'Your address'}:</b>{' '}
                          {formatAddress(b.serviceAddress)}
                        </span>
                      </p>
                    ) : (
                      isTech &&
                      [
                        'requested',
                        'confirmed',
                        'in_progress',
                        'awaiting_confirmation',
                        'completed',
                      ].includes(b.status) && (
                        <p className="muted small">
                          {b.status === 'requested'
                            ? 'The customer’s full address is shared after you accept this booking.'
                            : 'The customer has not added a full address. Ask them for it in the chat.'}
                        </p>
                      )
                    )}
                    {b.serviceTerms?.customerAcceptedAt && (
                      <p className="muted small">
                        Service terms confirmed: customer{' '}
                        {fmtDate(b.serviceTerms.customerAcceptedAt)}
                        {b.serviceTerms.technicianAcceptedAt
                          ? ` · technician ${fmtDate(b.serviceTerms.technicianAcceptedAt)}`
                          : ''}
                      </p>
                    )}
                    {b.status === 'completed' && (
                      <p className={`cash cash-${b.cashStatus}`}>
                        {b.cashStatus === 'customer_confirmed'
                          ? 'Cash payment settled.'
                          : b.cashStatus === 'technician_marked'
                            ? isTech
                              ? 'Waiting for the customer to confirm payment.'
                              : 'Technician marked cash received. Please confirm.'
                            : isTech
                              ? 'Collect cash, then mark it received.'
                              : 'Pay the technician in cash, then confirm.'}
                      </p>
                    )}
                    <div className="card-actions wrap">
                      {live && (
                        <Button
                          variant="secondary"
                          className="btn-sm"
                          icon={<MessageSquare size={16} />}
                          onClick={() => chat(b)}
                        >
                          Chat
                        </Button>
                      )}
                      {isTech && b.status === 'requested' && (
                        <>
                          <Button
                            className="btn-sm"
                            onClick={() =>
                              open('accept', b, {
                                price: b.price || '',
                                warrantyDays: '30',
                                terms: false,
                              })
                            }
                          >
                            Accept
                          </Button>
                          <Button
                            variant="secondary"
                            className="btn-sm"
                            loading={busy === b._id + 'd'}
                            onClick={() =>
                              run(
                                b._id + 'd',
                                () =>
                                  api.patch(`/bookings/${b._id}/respond`, { decision: 'decline' }),
                                'Booking declined.'
                              )
                            }
                          >
                            Decline
                          </Button>
                        </>
                      )}
                      {isTech && b.status === 'confirmed' && (
                        <Button
                          className="btn-sm"
                          loading={busy === b._id + 'in_progress'}
                          onClick={() => status(b, 'in_progress', 'Marked as in progress.')}
                        >
                          Start repair
                        </Button>
                      )}
                      {isTech && b.status === 'in_progress' && (
                        <Button
                          className="btn-sm"
                          loading={busy === b._id + 'awaiting_confirmation'}
                          onClick={() =>
                            status(b, 'awaiting_confirmation', 'Customer asked to confirm.')
                          }
                        >
                          Mark as finished
                        </Button>
                      )}
                      {!isTech && b.status === 'awaiting_confirmation' && (
                        <Button
                          className="btn-sm"
                          loading={busy === b._id + 'completed'}
                          onClick={() => status(b, 'completed', 'Repair confirmed.')}
                        >
                          Confirm repair is done
                        </Button>
                      )}
                      {b.status === 'completed' && isTech && b.cashStatus === 'pending' && (
                        <Button
                          className="btn-sm"
                          loading={busy === b._id + 'cash'}
                          onClick={() =>
                            run(
                              b._id + 'cash',
                              () => api.post(`/bookings/${b._id}/cash`),
                              'Cash marked as received.'
                            )
                          }
                        >
                          Mark cash received
                        </Button>
                      )}
                      {b.status === 'completed' &&
                        !isTech &&
                        b.cashStatus === 'technician_marked' && (
                          <Button
                            className="btn-sm"
                            loading={busy === b._id + 'cash'}
                            onClick={() =>
                              run(
                                b._id + 'cash',
                                () => api.post(`/bookings/${b._id}/cash`),
                                'Payment confirmed.'
                              )
                            }
                          >
                            Confirm cash paid
                          </Button>
                        )}
                      {b.status === 'completed' && isTech && b.warrantyDays > 0 && !b.warranty && (
                        <Button
                          variant="secondary"
                          className="btn-sm"
                          onClick={() => open('warranty', b, { coveredFault: '', exclusions: '' })}
                        >
                          Issue warranty
                        </Button>
                      )}
                      {b.status === 'completed' && !isTech && !b.reviewed && (
                        <Button
                          variant="secondary"
                          className="btn-sm"
                          onClick={() => open('review', b, { rating: 0, comment: '' })}
                        >
                          Leave a review
                        </Button>
                      )}
                      {b.warranty && (
                        <Button as={Link} to="/warranties" variant="ghost" className="btn-sm">
                          Warranty {b.warranty}
                        </Button>
                      )}
                      {['requested', 'confirmed'].includes(b.status) && (
                        <Button variant="danger-ghost" className="btn-sm" onClick={() => cancel(b)}>
                          Cancel
                        </Button>
                      )}
                      {['confirmed', 'in_progress', 'awaiting_confirmation', 'completed'].includes(
                        b.status
                      ) && (
                        <button
                          className="link-btn small"
                          onClick={() => open('dispute', b, { type: '', reason: '', evidence: [] })}
                        >
                          Report a problem
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Async>
      )}

      <Modal
        open={modal?.type === 'accept'}
        onClose={close}
        title="Accept booking"
        size="sm"
        footer={
          <Foot
            label="Accept booking"
            ok={Number(form.price) > 0 && !!form.terms}
            onGo={() =>
              run(
                'acc',
                () =>
                  api.patch(`/bookings/${modal.b._id}/respond`, {
                    decision: 'accept',
                    price: Number(form.price),
                    warrantyDays: Number(form.warrantyDays || 0),
                    ...serviceTermsBody(form.terms),
                  }),
                'Booking confirmed.'
              )
            }
          />
        }
      >
        <p className="muted">
          Quote your price for this job. The customer pays you in cash after the repair.
        </p>
        <Field label="Your price (PKR)">
          <input
            type="number"
            min="1"
            value={form.price || ''}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />
        </Field>
        <Field label="Warranty (days)" hint="Enter 0 for no warranty.">
          <input
            type="number"
            min="0"
            max="730"
            value={form.warrantyDays ?? ''}
            onChange={(e) => setForm({ ...form, warrantyDays: e.target.value })}
          />
        </Field>
        {modal?.type === 'accept' && (
          <ServiceTermsConfirm
            role="technician"
            category={modal.b.category}
            description={modal.b.description}
            price={Number(form.price) || null}
            priceNote="Enter your price above"
            warrantyDays={
              form.warrantyDays === '' || form.warrantyDays == null
                ? null
                : Number(form.warrantyDays)
            }
            checked={!!form.terms}
            onChange={(terms) => setForm({ ...form, terms })}
          />
        )}
      </Modal>
      <Modal
        open={modal?.type === 'warranty'}
        onClose={close}
        title="Issue warranty"
        size="sm"
        footer={
          <Foot
            label="Issue warranty"
            ok={(form.coveredFault || '').length >= 5}
            onGo={() =>
              run(
                'w',
                () =>
                  api.post(`/bookings/${modal.b._id}/warranty`, {
                    coveredFault: form.coveredFault,
                    ...(form.exclusions ? { exclusions: form.exclusions } : {}),
                  }),
                'Warranty issued.'
              )
            }
          />
        }
      >
        <Field label="What does the warranty cover?">
          <textarea
            rows={3}
            value={form.coveredFault || ''}
            onChange={(e) => setForm({ ...form, coveredFault: e.target.value })}
            placeholder="e.g. Fan motor and capacitor replaced"
          />
        </Field>
        <Field label="What is not covered? (optional)">
          <textarea
            rows={2}
            value={form.exclusions || ''}
            onChange={(e) => setForm({ ...form, exclusions: e.target.value })}
            placeholder="Unrelated damage and misuse excluded"
          />
        </Field>
      </Modal>
      <Modal
        open={modal?.type === 'review'}
        onClose={close}
        title="How did it go?"
        size="sm"
        footer={
          <Foot
            label="Submit review"
            ok={form.rating > 0}
            onGo={() =>
              run(
                'r',
                () =>
                  api.post(`/bookings/${modal.b._id}/reviews`, {
                    rating: form.rating,
                    comment: form.comment || '',
                  }),
                'Thanks for your review.'
              )
            }
          />
        }
      >
        <StarInput value={form.rating || 0} onChange={(rating) => setForm({ ...form, rating })} />
        <Field label="Comment (optional)">
          <textarea
            rows={3}
            maxLength={1000}
            value={form.comment || ''}
            onChange={(e) => setForm({ ...form, comment: e.target.value })}
          />
        </Field>
      </Modal>
      <Modal
        open={modal?.type === 'dispute'}
        onClose={close}
        title="Report a problem"
        footer={
          <Foot
            label="Send report"
            ok={!!form.type && (form.reason || '').length >= 10}
            onGo={() =>
              run(
                'dp',
                () =>
                  api.post('/disputes', {
                    booking: modal.b._id,
                    type: form.type,
                    reason: form.reason,
                    evidence: form.evidence || [],
                  }),
                'Report sent to our team.'
              )
            }
          />
        }
      >
        <p className="muted">
          Our team reviews every report and may look at the booking, messages and photos you attach.
          Please be accurate: knowingly false reports can lead to action on your account.
        </p>
        <Field
          label="What kind of problem is it?"
          hint={DISPUTE_TYPES.find((t) => t.id === form.type)?.hint}
        >
          <select
            value={form.type || ''}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            <option value="">Choose a type…</option>
            {DISPUTE_TYPES.filter((t) => !t.roles || t.roles.includes(user.role)).map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="What happened?"
          hint={`${(form.reason || '').length}/2000. At least 10 characters. Say what, where and when.`}
        >
          <textarea
            rows={4}
            maxLength={2000}
            value={form.reason || ''}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
        </Field>
        <ImageUploader
          urls={form.evidence || []}
          max={5}
          label="Photos or evidence (optional)"
          onChange={(evidence) => setForm({ ...form, evidence })}
        />
      </Modal>
    </main>
  );
}

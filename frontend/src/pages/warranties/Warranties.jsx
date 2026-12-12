import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import { api, categoryLabel, daysLeft, errorText, fmtDate, timeAgo, useData } from '../../lib.js';
import { Async, Badge, Button, Empty, Field, Modal, PageHeader, Tabs } from '../../ui.jsx';

export function Warranties() {
  const { user, toast, confirm } = useApp();
  const w = useData('/warranties');
  const c = useData('/claims');
  const [tab, setTab] = useState('warranties');
  const [claim, setClaim] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const isTech = user.role === 'technician';
  async function submitClaim() {
    setBusy(true);
    try {
      await api.post(`/warranties/${claim._id}/claims`, { description: text });
      toast.success('Claim sent to your technician.');
      setClaim(null);
      setText('');
      c.reload();
      setTab('claims');
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function update(cl, status, msg) {
    if (
      status === 'escalated' &&
      !(await confirm({
        title: 'Escalate this claim?',
        message: 'Our admin team will step in to review it.',
        confirmLabel: 'Escalate',
      }))
    )
      return;
    if (
      status === 'rejected' &&
      !(await confirm({
        title: 'Reject this claim?',
        message: 'The customer will be told the claim was rejected.',
        confirmLabel: 'Reject claim',
        tone: 'danger',
      }))
    )
      return;
    try {
      await api.patch(`/claims/${cl._id}/status`, { status });
      toast.success(msg);
      c.reload();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  return (
    <main className="container page">
      <PageHeader
        title="Warranties and claims"
        text="Every warranty is recorded here. If the same fault returns, ask for a free revisit."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'warranties', label: 'Warranties', count: w.data?.items?.length },
          { id: 'claims', label: 'Claims', count: c.data?.items?.length },
        ]}
      />
      {tab === 'warranties' ? (
        <Async
          q={{ ...w, data: w.data?.items }}
          rows={2}
          empty={
            <Empty
              icon="ShieldCheck"
              title="No warranties yet"
              text={
                isTech
                  ? 'Issue a warranty from a completed booking.'
                  : 'Your warranties appear after a technician issues them.'
              }
            />
          }
        >
          {(items) => (
            <div className="grid-cards">
              {items.map((x) => {
                const left = daysLeft(x.expiresAt),
                  pct = Math.max(0, Math.min(100, (left / x.days) * 100)),
                  live = left > 0 && x.status === 'active';
                return (
                  <article className="card warranty" key={x._id}>
                    <div className="job-top">
                      <Badge status={live ? 'active' : 'expired'} />
                      <span className="muted small">{x.number}</span>
                    </div>
                    <h3>{categoryLabel(x.category)}</h3>
                    <p>{x.coveredFault}</p>
                    <div className="bar">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    <p className="muted small">
                      {live ? `${left} day${left === 1 ? '' : 's'} left` : 'Expired'} · until{' '}
                      {fmtDate(x.expiresAt)}
                    </p>
                    {x.exclusions && <p className="muted small">Not covered: {x.exclusions}</p>}
                    {!isTech && live && (
                      <Button
                        className="btn-sm"
                        onClick={() => {
                          setClaim(x);
                          setText('');
                        }}
                      >
                        Claim a free revisit
                      </Button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </Async>
      ) : (
        <Async
          q={{ ...c, data: c.data?.items }}
          rows={2}
          empty={
            <Empty
              icon="ClipboardList"
              title="No claims"
              text="Claims you make or receive will be listed here."
            />
          }
        >
          {(items) => (
            <div className="stack">
              {items.map((x) => (
                <article className="card" key={x._id}>
                  <div className="job-top">
                    <Badge status={x.status} />
                    <span className="muted small">{timeAgo(x.createdAt)}</span>
                  </div>
                  <p className="prewrap">{x.description}</p>
                  <div className="card-actions wrap">
                    {isTech && ['submitted', 'reviewing'].includes(x.status) && (
                      <>
                        {x.status === 'submitted' && (
                          <Button
                            variant="secondary"
                            className="btn-sm"
                            onClick={() => update(x, 'reviewing', 'Claim marked as under review.')}
                          >
                            Start review
                          </Button>
                        )}
                        <Button
                          className="btn-sm"
                          onClick={() => update(x, 'revisit_scheduled', 'Revisit scheduled.')}
                        >
                          Arrange revisit
                        </Button>
                        <Button
                          variant="danger-ghost"
                          className="btn-sm"
                          onClick={() => update(x, 'rejected', 'Claim rejected.')}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {!isTech && x.status === 'revisit_scheduled' && (
                      <Button
                        className="btn-sm"
                        onClick={() => update(x, 'resolved', 'Great, claim resolved.')}
                      >
                        Revisit completed
                      </Button>
                    )}
                    {!isTech && !['resolved', 'rejected', 'escalated'].includes(x.status) && (
                      <Button
                        variant="secondary"
                        className="btn-sm"
                        onClick={() => update(x, 'escalated', 'Claim escalated to admin.')}
                      >
                        Escalate
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </Async>
      )}
      <Modal
        open={!!claim}
        onClose={() => setClaim(null)}
        title="Claim a free revisit"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setClaim(null)}>
              Cancel
            </Button>
            <Button loading={busy} disabled={text.trim().length < 10} onClick={submitClaim}>
              Send claim
            </Button>
          </>
        }
      >
        <p className="muted">
          Describe the same fault that has come back. Covered: {claim?.coveredFault}
        </p>
        <Field label="What's happening?" hint="At least 10 characters.">
          <textarea
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1500}
          />
        </Field>
      </Modal>
    </main>
  );
}

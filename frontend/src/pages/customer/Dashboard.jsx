import React from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import { categoryLabel, money, useData } from '../../lib.js';
import { RequestCard } from './RequestCard.jsx';
import { Async, Badge, Button, CountUp, Empty, PageHeader } from '../../ui.jsx';

export function Dashboard() {
  const { user } = useApp();
  const isCust = user.role === 'customer';
  const reqs = useData('/requests/mine', { skip: !isCust });
  const myBids = useData('/bids/mine', { skip: isCust });
  const books = useData('/bookings/mine');
  const bookings = books.data?.items || [];
  const active = bookings.filter((b) =>
    ['requested', 'confirmed', 'in_progress', 'awaiting_confirmation'].includes(b.status)
  );
  const done = bookings.filter((b) => b.status === 'completed').length;
  const requests = reqs.data?.items || [];
  const bids = myBids.data?.items || [];
  const tiles = isCust
    ? [
        ['Open requests', requests.filter((r) => r.status === 'open').length],
        ['Active bookings', active.length],
        ['Completed repairs', done],
      ]
    : [
        ['Pending bids', bids.filter((b) => b.status === 'pending').length],
        ['Active jobs', active.length],
        ['Jobs completed', done],
      ];
  return (
    <main className="container page">
      <PageHeader
        title={`Hello, ${user.name.split(' ')[0]}`}
        text={
          isCust ? "Here's what's happening with your repairs." : "Here's your work at a glance."
        }
        action={
          isCust ? (
            <Button as={Link} to="/requests/new" icon={<Plus size={18} />}>
              Post a repair
            </Button>
          ) : (
            <Button as={Link} to="/jobs" icon={<ArrowRight size={18} />}>
              Find jobs
            </Button>
          )
        }
      />
      {!isCust && user.skillStatus !== 'approved' && (
        <div className="notice notice-warn">
          <b>Choose your specialization.</b> You will not see jobs, bid or be booked until an admin
          approves your service category. <Link to="/profile">Choose your skill</Link>
        </div>
      )}
      {!isCust && user.skillStatus === 'approved' && user.primarySkill && (
        <p className="muted small">
          Your specialization: <b>{categoryLabel(user.primarySkill)}</b>
        </p>
      )}
      {!isCust && user.verification !== 'approved' && (
        <div className="notice notice-warn">
          <b>
            {user.verification === 'rejected'
              ? 'Your profile was not approved.'
              : 'Your profile is waiting for approval.'}
          </b>{' '}
          You can browse jobs now, but you can only bid once an admin verifies you.{' '}
          <Link to="/profile">Complete your profile</Link> to speed this up.
        </div>
      )}
      <div className="stat-row">
        {tiles.map(([l, v]) => (
          <div className="stat" key={l}>
            <b>
              <CountUp value={v} />
            </b>
            <span>{l}</span>
          </div>
        ))}
      </div>
      <div className="split dash">
        <section>
          <h2>{isCust ? 'My repair requests' : 'My bids'}</h2>
          {isCust ? (
            <Async
              q={{ ...reqs, data: reqs.data?.items }}
              rows={2}
              empty={
                <Empty
                  icon="ClipboardList"
                  title="No repairs posted yet"
                  text="Describe a problem and technicians will send you offers."
                  action={
                    <Button as={Link} to="/requests/new">
                      Post your first repair
                    </Button>
                  }
                />
              }
            >
              {(items) => (
                <div className="stack">
                  {items.map((r) => (
                    <RequestCard
                      key={r._id}
                      r={r}
                      reload={() => {
                        reqs.reload();
                        books.reload();
                      }}
                    />
                  ))}
                </div>
              )}
            </Async>
          ) : (
            <Async
              q={{ ...myBids, data: myBids.data?.items }}
              rows={2}
              empty={
                <Empty
                  icon="Gavel"
                  title="You haven't bid yet"
                  text="Open jobs are waiting for offers."
                  action={
                    <Button as={Link} to="/jobs">
                      Browse open jobs
                    </Button>
                  }
                />
              }
            >
              {(items) => (
                <div className="stack">
                  {items.map((b) => (
                    <Link to={`/jobs/${b.request?._id}`} className="card lift bid-card" key={b._id}>
                      <div>
                        <Badge status={b.status} />
                        <h3>{b.request?.title || 'Repair request'}</h3>
                        <p className="muted small">
                          {categoryLabel(b.request?.category)} · {b.durationHours} hrs ·{' '}
                          {b.warrantyDays} days warranty
                        </p>
                      </div>
                      <strong>{money(b.price)}</strong>
                    </Link>
                  ))}
                </div>
              )}
            </Async>
          )}
        </section>
        <aside>
          <h2>Active bookings</h2>
          <Async
            q={{ ...books, data: books.data ? active : null }}
            rows={1}
            empty={
              <div className="card">
                <p className="muted">Nothing in progress right now.</p>
              </div>
            }
          >
            {(items) => (
              <div className="stack">
                {items.slice(0, 4).map((b) => (
                  <Link to="/bookings" className="card lift mini-booking" key={b._id}>
                    <b>{categoryLabel(b.category)}</b>
                    <Badge status={b.status} />
                    <span className="muted small">
                      {isCust ? b.technician?.name : b.customer?.name}
                    </span>
                  </Link>
                ))}
                <Button as={Link} to="/bookings" variant="secondary" className="block">
                  View all bookings
                </Button>
              </div>
            )}
          </Async>
        </aside>
      </div>
    </main>
  );
}

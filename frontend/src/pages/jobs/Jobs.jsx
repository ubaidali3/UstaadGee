import { MapPin, Search } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import {
  CATEGORIES,
  categoryLabel,
  categoryOf,
  timeAgo,
  useData,
  useDebounced,
} from '../../lib.js';
import { Async, Button, Empty, Icon, PageHeader } from '../../ui.jsx';

export function Jobs() {
  const { user } = useApp();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const [city, setCity] = useState(sp.get('city') || '');
  const [area, setArea] = useState(sp.get('area') || '');
  const category = sp.get('category') || '';
  const isTech = user?.role === 'technician';
  const dq = useDebounced(q),
    dc = useDebounced(city),
    dar = useDebounced(area);
  const params = new URLSearchParams();
  if (dq) params.set('q', dq);
  if (dc) params.set('city', dc);
  if (dar) params.set('area', dar);
  // Technicians only ever receive their own category from the server; the category filter is for everyone else.
  if (category && !isTech) params.set('category', category);
  const res = useData(`/requests?${params}`);
  const setCat = (c) => {
    const n = new URLSearchParams(sp);
    c ? n.set('category', c) : n.delete('category');
    setSp(n, { replace: true });
  };
  return (
    <main className="container page">
      <PageHeader
        title="Open repair jobs"
        text="Technicians can bid on any job below. Customers get offers within hours."
        action={
          user?.role === 'customer' && (
            <Button as={Link} to="/requests/new">
              Post a repair
            </Button>
          )
        }
      />
      <div className="filters">
        <div className="search">
          <Search size={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search jobs, e.g. AC not cooling"
            aria-label="Search jobs"
          />
        </div>
        <div className="search small-search">
          <MapPin size={18} />
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            aria-label="City"
          />
        </div>
        <div className="search small-search">
          <MapPin size={18} />
          <input
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="Area"
            aria-label="Area"
          />
        </div>
      </div>
      {isTech ? (
        user.skillStatus === 'approved' ? (
          <p className="notice notice-info">
            Showing only <b>{categoryLabel(user.primarySkill)}</b> jobs, because that is your
            approved specialization.
          </p>
        ) : (
          <div className="notice notice-warn">
            <b>Your specialization is not approved yet.</b> You will see jobs once an admin approves
            your skill. <Link to="/profile">Choose your skill</Link>
          </div>
        )
      ) : (
        <div className="chips" role="group" aria-label="Category">
          <button className={!category ? 'on' : ''} onClick={() => setCat('')}>
            All
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={category === c.id ? 'on' : ''}
              onClick={() => setCat(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}
      <Async
        q={{ ...res, data: res.data?.items }}
        grid
        rows={6}
        empty={
          <Empty
            icon="BriefcaseBusiness"
            title="No jobs match"
            text="Try a different category or clear the search."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQ('');
                  setCity('');
                  setArea('');
                  setCat('');
                }}
              >
                Clear filters
              </Button>
            }
          />
        }
      >
        {(items) => (
          <div className="grid-cards">
            {items.map((x) => (
              <Link to={`/jobs/${x._id}`} className="card job-card lift" key={x._id}>
                <div className="job-top">
                  <span className="chip">
                    <Icon name={categoryOf(x.category)?.icon} size={14} />{' '}
                    {categoryLabel(x.category)}
                  </span>
                  <span className="muted small">{timeAgo(x.createdAt)}</span>
                </div>
                <h3>{x.title}</h3>
                <p className="clamp">{x.description}</p>
                {x.images?.[0] && (
                  <img className="job-thumb" src={x.images[0]} alt="" loading="lazy" />
                )}
                <div className="job-bottom">
                  <span className="meta">
                    <MapPin size={15} /> {x.area}, {x.city}
                  </span>
                  <span className={`bids-n ${x.bidCount ? 'has' : ''}`}>
                    {x.bidCount} {x.bidCount === 1 ? 'bid' : 'bids'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Async>
    </main>
  );
}

import { BadgeCheck, MapPin, Search } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CATEGORIES, categoryLabel, subtypeLabel, useData, useDebounced } from '../../lib.js';
import { Async, Avatar, Button, Empty, PageHeader, Stars } from '../../ui.jsx';

export function Technicians() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const dq = useDebounced(q);
  const cat = sp.get('category') || '';
  const [city, setCity] = useState(sp.get('city') || '');
  const dcity = useDebounced(city);
  const res = useData(
    `/technicians?q=${encodeURIComponent(dq)}${cat ? `&category=${cat}` : ''}${dcity ? `&city=${encodeURIComponent(dcity)}` : ''}`
  );
  const setCat = (c) => {
    const n = new URLSearchParams(sp);
    c ? n.set('category', c) : n.delete('category');
    setSp(n, { replace: true });
  };
  return (
    <main className="container page">
      <PageHeader
        title="Verified technicians"
        text="Every technician here was approved by our team. Open a profile to see skills, work photos and reviews."
      />
      <div className="filters">
        <div className="search">
          <Search size={18} />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              const n = new URLSearchParams(sp);
              e.target.value ? n.set('q', e.target.value) : n.delete('q');
              setSp(n, { replace: true });
            }}
            placeholder="Search by name or skill"
            aria-label="Search technicians"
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
      </div>
      <div className="chips" role="group" aria-label="Service category">
        <button className={!cat ? 'on' : ''} onClick={() => setCat('')}>
          All
        </button>
        {CATEGORIES.map((c) => (
          <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      <Async
        q={{ ...res, data: res.data?.items }}
        grid
        rows={6}
        empty={
          <Empty
            icon="Users"
            title="No technicians found"
            text="Try a different search. New technicians join every week."
          />
        }
      >
        {(items) => (
          <div className="grid-cards">
            {items.map((t) => (
              <article className="card tech-card lift" key={t._id}>
                <Link to={`/technicians/${t._id}`} className="tech-head">
                  <Avatar name={t.name} url={t.avatarUrl} size={56} />
                  <div>
                    <h3>
                      {t.name} <BadgeCheck size={17} className="verified" aria-label="Verified" />
                    </h3>
                    <span className="meta">
                      <MapPin size={14} /> {t.city || 'Location not listed'}
                    </span>
                  </div>
                </Link>
                <Stars value={t.rating} count={t.reviewCount} />
                <div className="tags">
                  <span className="chip">{categoryLabel(t.primarySkill)}</span>
                  {(t.subtypes || []).slice(0, 3).map((x) => (
                    <span key={x} className="tag">
                      {subtypeLabel(t.primarySkill, x)}
                    </span>
                  ))}
                </div>
                <div className="card-actions">
                  <Button
                    as={Link}
                    to={`/technicians/${t._id}`}
                    variant="secondary"
                    className="btn-sm"
                  >
                    View profile
                  </Button>
                  <Button as={Link} to={`/technicians/${t._id}/book`} className="btn-sm">
                    Book
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </Async>
    </main>
  );
}

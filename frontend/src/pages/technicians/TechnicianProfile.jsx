import React from 'react';
import { ArrowLeft, BadgeCheck, MapPin } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import { categoryLabel, fmtDate, subtypeLabel, useData } from '../../lib.js';
import { Async, Avatar, Button, Empty, PhotoGrid, Stars } from '../../ui.jsx';

export function TechnicianProfile() {
  const { id } = useParams();
  const { user } = useApp();
  const res = useData(`/technicians/${id}`, { pick: (r) => r.data.item });
  return (
    <main className="container page">
      <Link to="/technicians" className="back">
        <ArrowLeft size={16} /> All technicians
      </Link>
      <Async
        q={res}
        isEmpty={(d) => !d}
        rows={2}
        empty={<Empty icon="UserX" title="Technician not found" />}
      >
        {(t) => (
          <div className="split">
            <div className="stack">
              <section className="card profile-head">
                <Avatar name={t.name} url={t.avatarUrl} size={84} />
                <div>
                  <h1>
                    {t.name} <BadgeCheck className="verified" size={22} aria-label="Verified" />
                  </h1>
                  <p className="meta">
                    <MapPin size={16} />{' '}
                    {[t.area, t.city].filter(Boolean).join(', ') || 'Location not listed'}
                  </p>
                  <div className="tags">
                    {t.primarySkill ? (
                      <span className="chip">{categoryLabel(t.primarySkill)}</span>
                    ) : (
                      <span className="tag">Specialization pending</span>
                    )}
                    {(t.subtypes || []).map((x) => (
                      <span key={x} className="tag">
                        {subtypeLabel(t.primarySkill, x)}
                      </span>
                    ))}
                  </div>
                </div>
              </section>
              <section className="stat-row">
                <div className="stat">
                  <b>{t.rating ?? '–'}</b>
                  <span>Average rating</span>
                </div>
                <div className="stat">
                  <b>{t.reviewCount}</b>
                  <span>Reviews</span>
                </div>
                <div className="stat">
                  <b>{t.completedJobs}</b>
                  <span>Jobs completed</span>
                </div>
                <div className="stat">
                  <b>{fmtDate(t.createdAt).split(' ').slice(1).join(' ')}</b>
                  <span>Member since</span>
                </div>
              </section>
              {t.portfolioImages?.length > 0 && (
                <section className="card">
                  <h3>Recent work</h3>
                  <PhotoGrid urls={t.portfolioImages} />
                </section>
              )}
              <section className="card">
                <h3>Reviews</h3>
                {t.reviews.length === 0 ? (
                  <p className="muted">
                    No reviews yet. Reviews appear after customers complete a job.
                  </p>
                ) : (
                  <div className="reviews">
                    {t.reviews.map((r) => (
                      <div key={r._id} className="review">
                        <div className="review-top">
                          <Stars value={r.rating} />
                          <span className="muted small">
                            {r.customer} · {fmtDate(r.createdAt)}
                          </span>
                        </div>
                        {r.comment && <p>{r.comment}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
            <aside className="side-sticky">
              <div className="card">
                <h3>Book {t.name.split(' ')[0]}</h3>
                <p className="muted">
                  Send a request with the problem and your preferred time. The technician confirms
                  the price when they accept.
                </p>
                {user?.role === 'customer' ? (
                  <Button as={Link} to={`/technicians/${t._id}/book`} className="block">
                    Request a booking
                  </Button>
                ) : !user ? (
                  <Button
                    as={Link}
                    to="/login"
                    state={{ from: `/technicians/${t._id}` }}
                    className="block"
                  >
                    Sign in to book
                  </Button>
                ) : (
                  <p className="muted small">Only customer accounts can book technicians.</p>
                )}
              </div>
            </aside>
          </div>
        )}
      </Async>
    </main>
  );
}

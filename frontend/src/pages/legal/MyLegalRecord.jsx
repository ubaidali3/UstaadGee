import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import { LEGAL_META } from '../../legal/legalContent.js';
import { fmtDateTime, useData } from '../../lib.js';
import { DocLinks } from './DocLinks.jsx';

export function MyLegalRecord() {
  const { user } = useApp();
  const eligible = ['customer', 'technician'].includes(user.role);
  const res = useData('/legal/my-status', { skip: !eligible });
  if (!eligible) return null;
  const rows = res.data?.required || [];
  return (
    <section className="card">
      <h3>Legal agreements</h3>
      {res.error && !res.data ? (
        <p className="muted">Could not load your agreement records.</p>
      ) : !res.data ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <ul className="legal-record">
            {rows.map((d) => (
              <li key={d.type}>
                <Link to={LEGAL_META[d.type].path}>{d.title}</Link>
                <span className={`badge ${d.upToDate ? 'badge-ok' : 'badge-warn'}`}>
                  {d.upToDate ? `v${d.acceptedVersion} accepted` : 'Not accepted yet'}
                </span>
                <span className="muted small">{d.acceptedAt ? fmtDateTime(d.acceptedAt) : ''}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">
            The other policies (
            <DocLinks types={['cancellation', 'warranty', 'refund_payment']} newTab={false} />)
            apply to every booking and are confirmed again when you confirm a booking.
          </p>
        </>
      )}
    </section>
  );
}

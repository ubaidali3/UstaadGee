import React from 'react';
import { categoryLabel, fmtDateTime, useData } from '../../lib.js';
import { Async, Empty } from '../../ui.jsx';

/* Admin: blocked category / skill violations. */
export function AdminSecurity() {
  const q = useData('/admin/security-events');
  const TYPE = {
    category_mismatch: 'Category mismatch',
    skill_not_approved: 'Skill not approved',
    category_param_override: 'Category override attempt',
  };
  return (
    <Async
      q={{ ...q, data: q.data?.items }}
      rows={3}
      empty={
        <Empty
          icon="ShieldCheck"
          title="No blocked attempts"
          text="Attempts to access jobs outside a technician's approved category appear here."
        />
      }
    >
      {(items) => (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Technician</th>
                <th>Event</th>
                <th>Their skill</th>
                <th>Requested</th>
                <th>Route</th>
                <th>Count</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e._id}>
                  <td>{fmtDateTime(e.createdAt)}</td>
                  <td>
                    {e.user?.name || '—'}
                    <br />
                    <small className="muted">{e.user?.email}</small>
                  </td>
                  <td>{TYPE[e.type] || e.type}</td>
                  <td>{e.technicianSkill ? categoryLabel(e.technicianSkill) : '—'}</td>
                  <td>{e.requestedCategory ? categoryLabel(e.requestedCategory) : '—'}</td>
                  <td>
                    <small>{e.route}</small>
                  </td>
                  <td>
                    {e.userEventCount > 2 ? (
                      <span className="badge badge-bad">{e.userEventCount}</span>
                    ) : (
                      e.userEventCount
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Async>
  );
}

import React, { useState } from 'react';
import { fmtDateTime, useData, useDebounced } from '../../lib.js';
import { Async, Badge, Button, Empty, Modal } from '../../ui.jsx';

const STATUS_TONE = {
  current: ['Up to date', 'ok'],
  outdated: ['Needs new version', 'warn'],
  missing: ['Not accepted', 'bad'],
};

export function AdminLegalTab() {
  const [status, setStatus] = useState('all');
  const [role, setRole] = useState('all');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const url = `/admin/legal/acceptances?${new URLSearchParams({ ...(status !== 'all' && { status }), ...(role !== 'all' && { role }), ...(dq.trim() && { q: dq.trim() }) })}`;
  const res = useData(url, { pick: (r) => r.data });
  const [who, setWho] = useState(null);
  const hist = useData(`/admin/legal/users/${who?._id}`, { skip: !who });
  const s = res.data?.summary;
  return (
    <>
      {s && (
        <div className="stat-grid">
          {[
            ['Accounts checked', s.total],
            ['Up to date', s.current],
            ['Needs new version', s.outdated],
            ['Never accepted', s.missing],
          ].map(([l, v]) => (
            <div className="stat" key={l}>
              <b>{v}</b>
              <span>{l}</span>
            </div>
          ))}
        </div>
      )}
      <p className="muted small">
        Accounts created before the legal system existed show “Not accepted” until the user accepts.
        Showing the 500 most recent accounts.
      </p>
      <div className="admin-filters">
        <div className="chips">
          {[
            ['all', 'All'],
            ['current', 'Up to date'],
            ['outdated', 'Needs new version'],
            ['missing', 'Not accepted'],
          ].map(([v, l]) => (
            <button key={v} className={status === v ? 'on' : ''} onClick={() => setStatus(v)}>
              {l}
            </button>
          ))}
        </div>
        <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="all">All roles</option>
          <option value="customer">Customers</option>
          <option value="technician">Technicians</option>
        </select>
        <input
          aria-label="Search by name or email"
          placeholder="Search name or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <Async
        q={{ ...res, data: res.data?.items }}
        rows={3}
        empty={<Empty icon="FileText" title="No accounts match" />}
      >
        {(items) => (
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Accepted versions</th>
                  <th>Last accepted</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <b>{u.name}</b>
                      <br />
                      <span className="muted small">{u.email}</span>
                    </td>
                    <td>{u.role}</td>
                    <td>
                      <Badge tone={STATUS_TONE[u.status][1]}>{STATUS_TONE[u.status][0]}</Badge>
                    </td>
                    <td className="small">
                      {u.documents.map((d) => (
                        <div key={d.type}>
                          {d.title}:{' '}
                          {d.acceptedVersion
                            ? `v${d.acceptedVersion}${d.upToDate ? '' : ' (old)'}`
                            : 'none'}
                        </div>
                      ))}
                    </td>
                    <td className="small">
                      {u.lastAcceptedAt ? fmtDateTime(u.lastAcceptedAt) : 'Never'}
                    </td>
                    <td>
                      <Button variant="secondary" className="btn-sm" onClick={() => setWho(u)}>
                        History
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Async>
      <Modal
        open={!!who}
        onClose={() => setWho(null)}
        title={who ? `Acceptance history: ${who.name}` : ''}
        footer={
          <Button variant="ghost" onClick={() => setWho(null)}>
            Close
          </Button>
        }
      >
        <Async
          q={{ ...hist, data: hist.data?.history }}
          rows={2}
          empty={<p className="muted">This user has never accepted any document.</p>}
        >
          {(rows) => (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Version</th>
                    <th>Accepted</th>
                    <th>Via</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((h, i) => (
                    <tr key={i}>
                      <td>{h.title}</td>
                      <td>v{h.version}</td>
                      <td>{fmtDateTime(h.acceptedAt)}</td>
                      <td>{h.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
        <p className="muted small">
          Records are append-only: older acceptances are never overwritten.
        </p>
      </Modal>
    </>
  );
}

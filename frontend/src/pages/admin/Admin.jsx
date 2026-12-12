import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import {
  api,
  categoryLabel,
  errorText,
  fmtDate,
  fmtDateTime,
  formatAddress,
  isCompleteAddress,
  subtypeLabel,
  useData,
} from '../../lib.js';
import { AdminDisputes } from './AdminDisputes.jsx';
import { AdminLegalTab } from './AdminLegalTab.jsx';
import { AdminSecurity } from './AdminSecurity.jsx';
import { AdminSkillRequests } from './AdminSkillRequests.jsx';
import { SetSkillControl } from './SetSkillControl.jsx';
import { Async, Avatar, Badge, Button, CountUp, Empty, PageHeader, Tabs } from '../../ui.jsx';

export function Admin() {
  const { toast, confirm } = useApp();
  const [tab, setTab] = useState('overview');
  const ov = useData('/admin/overview');
  const techs = useData('/admin/technicians');
  const audit = useData('/admin/audit');
  const [filter, setFilter] = useState('pending');
  const t = ov.data || {};
  async function verify(x, verification) {
    try {
      await api.patch(`/admin/technicians/${x._id}/verification`, { verification });
      toast.success(`${x.name} is now ${verification}.`);
      techs.reload();
      ov.reload();
      audit.reload();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  async function suspend(x) {
    if (
      !x.suspended &&
      !(await confirm({
        title: `Suspend ${x.name}?`,
        message: "They will be signed out and can't use their account until restored.",
        confirmLabel: 'Suspend',
        tone: 'danger',
      }))
    )
      return;
    try {
      await api.patch(`/admin/technicians/${x._id}/suspend`, { suspended: !x.suspended });
      toast.success(x.suspended ? 'Account restored.' : 'Account suspended.');
      techs.reload();
      audit.reload();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  const list = (techs.data?.items || []).filter(
    (x) => filter === 'all' || x.verification === filter
  );
  return (
    <main className="container page">
      <PageHeader
        title="Admin panel"
        text="Verify technicians, resolve disputes and review activity."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'technicians', label: 'Technicians', count: t.pending || undefined },
          { id: 'disputes', label: 'Reports & disputes', count: t.openDisputes || undefined },
          { id: 'skills', label: 'Skill requests' },
          { id: 'security', label: 'Security' },
          { id: 'legal', label: 'Legal' },
          { id: 'audit', label: 'Activity log' },
        ]}
      />
      {tab === 'overview' && (
        <Async q={{ ...ov, data: ov.data ? [ov.data] : null }} rows={2} empty={null}>
          {() => (
            <div className="stat-grid">
              {[
                ['Users', t.users],
                ['Customers', t.customers],
                ['Technicians', t.technicians],
                ['Awaiting approval', t.pending],
                ['Open requests', t.openRequests],
                ['Bookings', t.bookings],
                ['Completed', t.completed],
                ['Open claims', t.openClaims],
                ['Open disputes', t.openDisputes],
              ].map(([l, v]) => (
                <div className="stat" key={l}>
                  <b>
                    <CountUp value={v || 0} />
                  </b>
                  <span>{l}</span>
                </div>
              ))}
            </div>
          )}
        </Async>
      )}
      {tab === 'technicians' && (
        <>
          <div className="chips">
            {[
              ['pending', 'Pending'],
              ['approved', 'Approved'],
              ['rejected', 'Rejected'],
              ['all', 'All'],
            ].map(([v, l]) => (
              <button key={v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>
                {l}
              </button>
            ))}
          </div>
          <Async
            q={{ ...techs, data: techs.data ? list : null }}
            rows={3}
            empty={<Empty icon="Users" title="No technicians in this list" />}
          >
            {(items) => (
              <div className="stack">
                {items.map((x) => (
                  <article className="card admin-row" key={x._id}>
                    <Avatar name={x.name} url={x.avatarUrl} size={46} />
                    <div className="grow">
                      <h3>
                        {x.name} {x.suspended && <span className="badge badge-bad">Suspended</span>}
                      </h3>
                      <p className="muted small">
                        {x.email} ·{' '}
                        {(isCompleteAddress(x.address)
                          ? formatAddress(x.address)
                          : [x.area, x.city].filter(Boolean).join(', ')) || 'No location'}{' '}
                        · joined {fmtDate(x.createdAt)}
                      </p>
                      <p className="small">
                        <b>
                          {x.skillStatus === 'approved' && x.primarySkill
                            ? categoryLabel(x.primarySkill)
                            : 'No skill selected'}
                        </b>
                        {x.subtypes?.length
                          ? ' · ' +
                            x.subtypes.map((id) => subtypeLabel(x.primarySkill, id)).join(', ')
                          : ''}
                      </p>
                      <SetSkillControl
                        tech={x}
                        onDone={() => {
                          techs.reload();
                          audit.reload();
                        }}
                      />
                    </div>
                    <Badge status={x.verification} />
                    <div className="card-actions">
                      {x.verification !== 'approved' && (
                        <Button className="btn-sm" onClick={() => verify(x, 'approved')}>
                          Approve
                        </Button>
                      )}
                      {x.verification !== 'rejected' && (
                        <Button
                          variant="secondary"
                          className="btn-sm"
                          onClick={() => verify(x, 'rejected')}
                        >
                          Reject
                        </Button>
                      )}
                      <Button variant="danger-ghost" className="btn-sm" onClick={() => suspend(x)}>
                        {x.suspended ? 'Restore' : 'Suspend'}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Async>
        </>
      )}
      {tab === 'disputes' && (
        <AdminDisputes
          onChanged={() => {
            ov.reload();
            audit.reload();
          }}
        />
      )}
      {tab === 'skills' && (
        <AdminSkillRequests
          onChanged={() => {
            techs.reload();
            audit.reload();
          }}
        />
      )}
      {tab === 'security' && <AdminSecurity />}
      {tab === 'legal' && <AdminLegalTab />}
      {tab === 'audit' && (
        <Async
          q={{ ...audit, data: audit.data?.items }}
          rows={3}
          empty={<Empty icon="FileText" title="No activity yet" />}
        >
          {(items) => (
            <div className="card table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Admin</th>
                    <th>Action</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((a) => (
                    <tr key={a._id}>
                      <td>{fmtDateTime(a.createdAt)}</td>
                      <td>{a.admin?.name || 'Admin'}</td>
                      <td>{a.action}</td>
                      <td>{a.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
      )}
    </main>
  );
}

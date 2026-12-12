import React from 'react';
import { Check, CheckCheck } from 'lucide-react';
import { useApp } from '../../ctx.jsx';
import { api, errorText, timeAgo, useData } from '../../lib.js';
import { Async, Button, Empty, PageHeader } from '../../ui.jsx';

export function Notifications() {
  const { refreshUnread, toast } = useApp();
  const res = useData('/notifications');
  const items = res.data?.items || [];
  const unread = items.filter((n) => !n.read).length;
  async function mark(n) {
    res.setData({ items: items.map((x) => (x._id === n._id ? { ...x, read: true } : x)) });
    try {
      await api.patch(`/notifications/${n._id}/read`);
      refreshUnread();
    } catch (e) {
      toast.error(errorText(e));
      res.reload();
    }
  }
  async function markAll() {
    res.setData({ items: items.map((x) => ({ ...x, read: true })) });
    try {
      await api.patch('/notifications/read-all');
      refreshUnread();
    } catch (e) {
      toast.error(errorText(e));
      res.reload();
    }
  }
  return (
    <main className="container page narrow">
      <PageHeader
        title="Notifications"
        action={
          unread > 0 && (
            <Button
              variant="secondary"
              className="btn-sm"
              icon={<CheckCheck size={16} />}
              onClick={markAll}
            >
              Mark all as read
            </Button>
          )
        }
      />
      <Async
        q={{ ...res, data: res.data ? items : null }}
        rows={4}
        empty={
          <Empty
            icon="Bell"
            title="You're all caught up"
            text="Bids, bookings and messages will show up here."
          />
        }
      >
        {(list) => (
          <div className="stack tight">
            {list.map((n) => (
              <div className={`card note ${n.read ? '' : 'unread'}`} key={n._id}>
                <span className="note-dot" aria-hidden="true" />
                <div>
                  <p>{n.text}</p>
                  <small className="muted">{timeAgo(n.createdAt)}</small>
                </div>
                {!n.read && (
                  <button className="icon-btn" aria-label="Mark as read" onClick={() => mark(n)}>
                    <Check size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Async>
    </main>
  );
}

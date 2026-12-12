import { ArrowLeft, Send } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import { api, categoryLabel, errorText, fmtDateTime, timeAgo, useData } from '../../lib.js';
import { Async, Avatar, Button, Empty, PageHeader } from '../../ui.jsx';

export function Messages() {
  const { user, toast } = useApp();
  const [sp, setSp] = useSearchParams();
  const selected = sp.get('c');
  const convs = useData('/conversations', { interval: 15000 });
  const msgs = useData(`/conversations/${selected}/messages`, { skip: !selected, interval: 4000 });
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const end = useRef(null);
  const count = msgs.data?.items?.length || 0;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [count, selected]);
  const list = convs.data?.items || [];
  const current = list.find((c) => c._id === selected);
  const other = (c) => (user.role === 'technician' ? c.customer : c.technician);

  async function send(e) {
    e?.preventDefault();
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    try {
      await api.post(`/conversations/${selected}/messages`, { text: t });
      setText('');
      msgs.reload();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSending(false);
    }
  }
  return (
    <main className="container page">
      <PageHeader title="Messages" text="Chat with your technician or customer about a booking." />
      <div className={`chat ${selected ? 'open' : ''}`}>
        <aside className="chat-list">
          <Async
            q={{ ...convs, data: convs.data ? list : null }}
            rows={3}
            empty={
              <Empty
                icon="MessageSquare"
                title="No conversations yet"
                text="Open a chat from a confirmed booking."
                action={
                  <Button as={Link} to="/bookings" variant="secondary">
                    Go to bookings
                  </Button>
                }
              />
            }
          >
            {(items) =>
              items.map((c) => (
                <button
                  key={c._id}
                  className={`chat-item ${c._id === selected ? 'on' : ''}`}
                  onClick={() => setSp({ c: c._id })}
                >
                  <Avatar name={other(c)?.name} url={other(c)?.avatarUrl} size={42} />
                  <span>
                    <b>{other(c)?.name || 'Participant'}</b>
                    <small>
                      {categoryLabel(c.booking?.category)} · {timeAgo(c.updatedAt)}
                    </small>
                  </span>
                </button>
              ))
            }
          </Async>
        </aside>
        <section className="chat-pane">
          {!selected ? (
            <div className="chat-blank">
              <Empty
                icon="MessageSquare"
                title="Select a conversation"
                text="Your messages will show up here."
              />
            </div>
          ) : (
            <>
              <div className="chat-head">
                <button
                  className="icon-btn back-btn"
                  aria-label="Back to conversations"
                  onClick={() => setSp({})}
                >
                  <ArrowLeft size={20} />
                </button>
                <Avatar
                  name={current && other(current)?.name}
                  url={current && other(current)?.avatarUrl}
                  size={38}
                />
                <div>
                  <b>{(current && other(current)?.name) || 'Conversation'}</b>
                  <small>{categoryLabel(current?.booking?.category)}</small>
                </div>
              </div>
              <div className="chat-body">
                {msgs.loading && !msgs.data ? (
                  <p className="muted center">Loading messages…</p>
                ) : msgs.error && !msgs.data ? (
                  <p className="form-error">{msgs.error}</p>
                ) : count === 0 ? (
                  <p className="muted center">No messages yet. Say hello.</p>
                ) : (
                  msgs.data.items.map((m) => {
                    const mine = String(m.sender) === String(user.id);
                    return (
                      <div key={m._id} className={`bubble ${mine ? 'me' : 'them'}`}>
                        <p>{m.text}</p>
                        <small>{fmtDateTime(m.createdAt)}</small>
                      </div>
                    );
                  })
                )}
                <div ref={end} />
              </div>
              <form className="chat-input" onSubmit={send}>
                <textarea
                  rows={1}
                  maxLength={2000}
                  value={text}
                  placeholder="Type a message"
                  aria-label="Message"
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <Button
                  loading={sending}
                  aria-label="Send message"
                  disabled={!text.trim()}
                  icon={<Send size={18} />}
                />
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

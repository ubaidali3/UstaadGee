import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { Button, Modal } from './ui.jsx';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children, value }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const id = useRef(0);
  const push = useCallback((type, text) => {
    const k = ++id.current;
    setToasts((t) => [...t.slice(-3), { k, type, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.k !== k)), type === 'error' ? 6500 : 4000);
  }, []);
  const toast = useRef({
    success: (t) => push('success', t),
    error: (t) => push('error', t),
    info: (t) => push('info', t),
  }).current;
  const confirm = useCallback(
    (opts) => new Promise((resolve) => setDialog({ ...opts, resolve })),
    []
  );
  const close = (v) => {
    dialog?.resolve(v);
    setDialog(null);
  };
  const Ic = { success: CheckCircle2, error: AlertTriangle, info: Info };
  return (
    <Ctx.Provider value={{ ...value, toast, confirm }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => {
          const I = Ic[t.type];
          return (
            <div key={t.k} className={`toast toast-${t.type}`} role="status">
              <I size={19} />
              <span>{t.text}</span>
              <button
                aria-label="Dismiss"
                onClick={() => setToasts((x) => x.filter((y) => y.k !== t.k))}
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
      <Modal
        open={!!dialog}
        onClose={() => close(false)}
        title={dialog?.title || 'Are you sure?'}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => close(false)}>
              {dialog?.cancelLabel || 'Keep it'}
            </Button>
            <Button
              variant={dialog?.tone === 'danger' ? 'danger' : 'primary'}
              onClick={() => close(true)}
            >
              {dialog?.confirmLabel || 'Confirm'}
            </Button>
          </>
        }
      >
        <p>{dialog?.message}</p>
      </Modal>
    </Ctx.Provider>
  );
}

import { RefreshCw } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { api, errorText } from '../lib/api.js';

// Self-hosted captcha. The parent keeps { token, answer } via onChange and bumps `reloadKey` after a failed
// attempt (a captcha can be tried only once). If the server has captcha switched off, nothing is shown.
export function Captcha({ onChange, reloadKey = 0, disabled }) {
  const [img, setImg] = useState('');
  const [token, setToken] = useState('');
  const [answer, setAnswer] = useState('');
  const [state, setState] = useState('loading'); // loading | ready | off | error
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setState('loading');
    setAnswer('');
    setErr('');
    onChange({ token: '', answer: '', required: true });
    try {
      const { data } = await api.get('/auth/captcha');
      if (!data.enabled) {
        setState('off');
        onChange({ token: '', answer: '', required: false });
        return;
      }
      setImg(data.image);
      setToken(data.token);
      setState('ready');
      onChange({ token: data.token, answer: '', required: true });
    } catch (e) {
      setErr(errorText(e));
      setState('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  if (state === 'off') return null;
  return (
    <div className="captcha">
      <span className="field-label">Security check</span>
      <div className="captcha-row">
        {state === 'ready' ? (
          <img src={img} alt="Captcha: type the characters you see" width="180" height="64" />
        ) : (
          <div className="captcha-ph">{state === 'error' ? 'Could not load' : 'Loading…'}</div>
        )}
        <button
          type="button"
          className="icon-btn"
          aria-label="Get a new captcha image"
          onClick={load}
          disabled={disabled}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      <input
        required
        className="captcha-input"
        value={answer}
        maxLength={8}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="Type the characters above"
        aria-label="Captcha answer"
        disabled={state !== 'ready'}
        onChange={(e) => {
          setAnswer(e.target.value);
          onChange({ token, answer: e.target.value, required: true });
        }}
      />
      {err && <span className="field-error">{err}</span>}
    </div>
  );
}

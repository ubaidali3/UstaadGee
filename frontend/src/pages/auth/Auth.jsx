import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  Eye,
  EyeOff,
  Hammer,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import { acceptancePayload } from '../../legal/legalContent.js';
import { api, emptyAddress, errorText, validateAddress } from '../../lib.js';
import { AddressFields } from '../../components/AddressFields.jsx';
import { SkillPicker } from '../../components/SkillPicker.jsx';
import { AcceptCheckbox } from '../legal/AcceptCheckbox.jsx';
import { Button, Captcha, Field, OtpInput } from '../../ui.jsx';

function strength(p) {
  let s = 0;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 16) s++;
  return s;
}

export function Auth({ type }) {
  const { setUser, toast } = useApp();
  const navigate = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'customer' });
  const [show, setShow] = useState(false);
  const [challenge, setChallenge] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cool, setCool] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState('');
  const [address, setAddress] = useState(emptyAddress());
  const [skill, setSkill] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [captcha, setCaptcha] = useState({ token: '', answer: '', required: true });
  const [captchaKey, setCaptchaKey] = useState(0);
  const isLogin = type === 'login';
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const firstRun = useRef(true);
  useEffect(() => {
    setChallenge('');
    setCode('');
    setError('');
    // New captcha when switching between sign in and register (the first one loads by itself).
    if (firstRun.current) firstRun.current = false;
    else setCaptchaKey((k) => k + 1);
  }, [type]);
  useEffect(() => {
    if (cool <= 0) return;
    const t = setTimeout(() => setCool((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cool]);

  async function submit(e) {
    e?.preventDefault();
    setError('');
    if (!isLogin) {
      const errs = validateAddress(address);
      if (form.role === 'technician' && !skill) errs.skill = 'Select the one skill you work in';
      setFieldErrors(errs);
      if (Object.keys(errs).length) {
        setError('Please fix the highlighted fields.');
        return;
      }
    }
    if (!isLogin && !agreed) {
      setAgreeError('You must agree to continue.');
      return;
    }
    if (captcha.required && (!captcha.token || !captcha.answer.trim())) {
      setError('Please type the characters from the captcha image.');
      return;
    }
    setBusy(true);
    try {
      // The server re-checks the acceptance; the checkbox alone is not trusted.
      const r = await api.post(
        isLogin ? '/auth/login' : '/auth/register',
        isLogin
          ? { ...form, captchaToken: captcha.token, captchaAnswer: captcha.answer }
          : {
              ...form,
              address,
              ...(form.role === 'technician' ? { primarySkill: skill } : {}),
              acceptedDocuments: acceptancePayload(form.role),
              captchaToken: captcha.token,
              captchaAnswer: captcha.answer,
            }
      );
      setChallenge(r.data.challengeToken);
      setCode('');
      setCool(60);
    } catch (err) {
      setError(errorText(err));
      // A captcha can be tried only once, so always show a fresh one after a failed attempt.
      setCaptchaKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }
  async function verify(c = code) {
    if (c.length !== 6 || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/auth/2fa/verify', { challengeToken: challenge, code: c });
      setUser(r.data.user);
      toast.success(
        isLogin ? `Welcome back, ${r.data.user.name.split(' ')[0]}.` : 'Your account is ready.'
      );
      const dest = loc.state?.from || (r.data.user.role === 'admin' ? '/admin' : '/dashboard');
      navigate(dest, { replace: true });
    } catch (err) {
      setError(errorText(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/2fa/resend', { challengeToken: challenge });
      toast.success('A new code is on its way.');
      setCool(60);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  const sc = strength(form.password);

  return (
    <main className="auth">
      <aside className="auth-side">
        <div>
          <h2>{isLogin ? 'Good to see you again.' : 'Repairs, sorted by competition.'}</h2>
          <ul>
            <li>
              <BadgeCheck size={20} /> Every technician is checked by our team before they can bid.
            </li>
            <li>
              <Banknote size={20} /> Pay in cash after the work is done. Nothing in advance.
            </li>
            <li>
              <ShieldCheck size={20} /> A written warranty is recorded for each job.
            </li>
          </ul>
        </div>
        <p className="auth-foot">Your email is only used to send sign-in codes.</p>
      </aside>
      <section className="auth-main">
        <div className="auth-card">
          {challenge ? (
            <div className="otp-step">
              <div className="otp-icon">
                <Mail size={26} />
              </div>
              <h1>Check your email</h1>
              <p className="lead">
                We sent a 6-digit code to <b>{form.email}</b>. It expires in 5 minutes.
              </p>
              <OtpInput value={code} onChange={setCode} onComplete={verify} disabled={busy} />
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <Button
                className="block"
                loading={busy}
                disabled={code.length !== 6}
                onClick={() => verify()}
              >
                Verify and continue
              </Button>
              <div className="otp-actions">
                <button className="link-btn" disabled={busy || cool > 0} onClick={resend}>
                  {cool > 0 ? `Resend code in ${cool}s` : 'Resend code'}
                </button>
                <button
                  className="link-btn"
                  onClick={() => {
                    setChallenge('');
                    setError('');
                  }}
                >
                  <ArrowLeft size={14} /> Change email
                </button>
              </div>
              <p className="muted small">
                Can't find it? Check your spam folder. After 6 wrong codes, sign-in is paused for 10
                minutes.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate={false}>
              <h1>{isLogin ? 'Sign in' : 'Create your account'}</h1>
              <p className="lead">
                {isLogin
                  ? "Enter your email and password. We'll email you a code to confirm it's you."
                  : "It takes about a minute. We'll email you a code to confirm your address."}
              </p>
              {!isLogin && (
                <div className="role-pick" role="radiogroup" aria-label="Account type">
                  {[
                    ['customer', UserRound, 'I need a repair', 'Post jobs and hire technicians'],
                    ['technician', Hammer, "I'm a technician", 'Bid on jobs and grow your work'],
                  ].map(([v, I, t, d]) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={form.role === v}
                      key={v}
                      className={form.role === v ? 'on' : ''}
                      onClick={() => {
                        setForm({ ...form, role: v });
                        setAgreed(false);
                        setAgreeError('');
                        setSkill('');
                        setFieldErrors({});
                      }}
                    >
                      <I size={22} />
                      <b>{t}</b>
                      <span>{d}</span>
                    </button>
                  ))}
                </div>
              )}
              {!isLogin && (
                <Field label="Full name">
                  <input
                    required
                    minLength={2}
                    autoComplete="name"
                    value={form.name}
                    onChange={set('name')}
                    placeholder="e.g.username"
                  />
                </Field>
              )}
              <Field label="Email">
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={set('email')}
                  placeholder="you@example.com"
                />
              </Field>
              <Field label="Password" hint={!isLogin ? 'At least 12 characters.' : undefined}>
                <div className="pw">
                  <input
                    required
                    type={show ? 'text' : 'password'}
                    minLength={isLogin ? undefined : 12}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    value={form.password}
                    onChange={set('password')}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={show ? 'Hide password' : 'Show password'}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </Field>
              {!isLogin && form.password && (
                <div className="meter" aria-label={`Password strength ${sc} of 4`}>
                  {[1, 2, 3, 4].map((n) => (
                    <i key={n} className={sc >= n ? `on s${sc}` : ''} />
                  ))}
                  <span>{['Too weak', 'Weak', 'Okay', 'Good', 'Strong'][sc]}</span>
                </div>
              )}
              {!isLogin && form.role === 'technician' && (
                <SkillPicker
                  value={skill}
                  onChange={(v) => {
                    setSkill(v);
                    setFieldErrors((e) => ({ ...e, skill: undefined }));
                  }}
                  error={fieldErrors.skill}
                />
              )}
              {!isLogin && (
                <AddressFields value={address} onChange={setAddress} errors={fieldErrors} />
              )}
              {!isLogin && (
                <AcceptCheckbox
                  role={form.role}
                  checked={agreed}
                  error={agreeError}
                  onChange={(v) => {
                    setAgreed(v);
                    if (v) setAgreeError('');
                  }}
                />
              )}
              <Captcha onChange={setCaptcha} reloadKey={captchaKey} disabled={busy} />
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <Button className="block" loading={busy}>
                {isLogin ? 'Email me a code' : 'Create account'}
              </Button>
              <p className="switch">
                {isLogin ? (
                  <>
                    New here?{' '}
                    <Link to="/register" state={loc.state}>
                      Create an account
                    </Link>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <Link to="/login" state={loc.state}>
                      Sign in
                    </Link>
                  </>
                )}
              </p>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Brand } from '../components/Brand';
import { useAuth } from '../context/auth';
import { slots } from '../model';
import { api, errorMessage } from '../services/api';

export function AuthPage({ signup = false }: { signup?: boolean }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});

  if (auth.session) return <Navigate to="/dashboard" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const errors: Record<string, string> = {};
    if (signup && !name) errors.name = 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      errors.email = 'Please enter a valid email.';
    if (!password) errors.password = 'Please enter your password.';
    else if (signup && password.trim().length < 8)
      errors.password = 'Use at least 8 characters.';
    else if (new TextEncoder().encode(password).length > 72)
      errors.password = 'Password must be at most 72 bytes.';
    setFields(errors);
    setError('');
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      if (signup) {
        await api.signup({ name, email, password });
        navigate('/login', { replace: true, state: { registered: true } });
      } else {
        auth.signIn(await api.login({ email, password }));
        navigate('/dashboard', { replace: true });
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-form-side">
        <Brand />
        <div className="auth-content">
          <h1>{signup ? 'Create your account' : 'Log in to Sweety'}</h1>
          <p className="muted">
            {signup
              ? 'Start your personal blood glucose log.'
              : 'Open your blood glucose log.'}
          </p>
          {location.state?.registered && (
            <p className="notice" role="status">
              Account created. You can log in now.
            </p>
          )}
          <form noValidate onSubmit={submit} className="form-stack">
            {signup && (
              <label>
                Full name
                <input
                  name="name"
                  placeholder="Your name"
                  autoComplete="name"
                  maxLength={100}
                  required
                  aria-invalid={!!fields.name}
                  aria-describedby={fields.name ? 'name-error' : undefined}
                />
                {fields.name && (
                  <small className="error-text" id="name-error" role="alert">
                    {fields.name}
                  </small>
                )}
              </label>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
                aria-invalid={!!fields.email}
                aria-describedby={fields.email ? 'email-error' : undefined}
              />
              {fields.email && (
                <small className="error-text" id="email-error" role="alert">
                  {fields.email}
                </small>
              )}
            </label>
            <div className="password-field">
              <label htmlFor="password">Password</label>
              <span className="password-wrap">
                <input
                  id="password"
                  name="password"
                  type={visible ? 'text' : 'password'}
                  placeholder={
                    signup ? 'At least 8 characters' : 'Your password'
                  }
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  required
                  aria-invalid={!!fields.password}
                  aria-describedby={
                    fields.password ? 'password-error' : undefined
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </button>
              </span>
              {fields.password && (
                <small className="error-text" id="password-error" role="alert">
                  {fields.password}
                </small>
              )}
            </div>
            {error && (
              <p className="error-banner" role="alert">
                {error}
              </p>
            )}
            <button
              className="primary justify-between"
              type="submit"
              disabled={busy}
            >
              {busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}
              <ArrowRight aria-hidden />
            </button>
          </form>
          <p className="muted auth-switch">
            {signup ? 'Already have an account?' : 'New to Sweety?'}{' '}
            <Link to={signup ? '/login' : '/signup'}>
              {signup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </section>
      <aside className="auth-aside">
        <div>
          <h2>
            Your daily
            <br />
            glucose log
          </h2>
          <p>Record up to four readings a day and review them over time.</p>
          <ul className="auth-slots">
            {slots.map((slot) => (
              <li key={slot.key}>
                <span aria-hidden />
                {slot.label}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </main>
  );
}

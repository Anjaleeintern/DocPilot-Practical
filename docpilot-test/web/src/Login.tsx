import { FormEvent, useState } from 'react';
import { ApiError, api, tokenStore } from './api';

export default function Login({ onLogin }: { onLogin: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('asha@test.com');
  const [password, setPassword] = useState('test1234');
  const [referralCode, setReferralCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function switchMode() {
    setError('');
    if (mode === 'login') {
      setMode('signup');
      setEmail('');
      setPassword('');
    } else {
      setMode('login');
      setEmail('asha@test.com');
      setPassword('test1234');
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token } =
        mode === 'login'
          ? await api.login(email, password)
          : await api.signup(name, email, password, referralCode);
      tokenStore.set(token);
      onLogin();
    } catch (err) {
      if (mode === 'login') {
        setError('Email or password is wrong');
      } else if (err instanceof ApiError) {
        const messages: Record<string, string> = {
          MISSING_FIELDS: 'Please fill in name, email, and password',
          WEAK_PASSWORD: 'Password must be at least 6 characters',
          EMAIL_TAKEN: 'An account with this email already exists',
          INVALID_REFERRAL_CODE: 'Referral code does not exist',
        };
        setError(messages[err.code] || 'Could not sign up');
      } else {
        setError('Could not sign up');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center">
      <form className="card login" onSubmit={submit}>
        <h1>DocPilot</h1>
        <p className="muted">PDF tools for everyone</p>
        {mode === 'signup' && (
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label>
          Email
          <input value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {mode === 'signup' && (
          <label>
            Referral code (optional)
            <input
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              placeholder="e.g. AB12CD"
            />
          </label>
        )}
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>
          {busy ? (mode === 'login' ? 'Logging in…' : 'Signing up…') : mode === 'login' ? 'Log in' : 'Sign up'}
        </button>
        <button type="button" className="link" onClick={switchMode}>
          {mode === 'login' ? 'Need an account? Sign up' : 'Already have an account? Log in'}
        </button>
      </form>
    </div>
  );
}

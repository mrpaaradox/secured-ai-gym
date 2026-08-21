'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, setSession, getSession } from '@/lib/client';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);

  // Already signed in? Go straight to the dashboard.
  useEffect(() => {
    if (getSession()) router.replace('/');
  }, [router]);

  async function submit() {
    // Validate inputs BEFORE hitting the API.
    if (!email.trim() || !password.trim()) {
      setMsg('Please enter both email and password.');
      setErr(true);
      return;
    }
    if (!name.trim()) {
      setMsg('Please enter a name to register.');
      setErr(true);
      return;
    }

    setBusy(true);
    setMsg('');
    setErr(false);
    try {
      const data = await apiFetch(null, '/api/auth/register', {
        method: 'POST',
        body: { email, password, name },
      });
      setSession(data.token, data.user);
      router.replace('/');
    } catch (e: any) {
      setMsg(e.message);
      setErr(true);
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="auth-header">
          <h1 className="auth-title">Sign Up</h1>
          <p className="auth-desc">Enter your details below to create your account</p>
        </div>

        <form
          className="auth-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div>
            <label className="label" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              className="input"
              placeholder="Ada Lovelace"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              placeholder="m@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              className="input"
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {msg && (
            <p className={`msg ${err ? 'err' : 'ok'}`} style={{ margin: 0 }}>
              {msg}
            </p>
          )}

          <button className="button button-block" type="submit" disabled={busy}>
            Sign Up
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link href="/login" className="link">Sign In</Link>
        </p>
      </div>
    </div>
  );
}

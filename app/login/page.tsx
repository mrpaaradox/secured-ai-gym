'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, setSession, getSession } from '@/lib/client';

export default function LoginPage() {
  const router = useRouter();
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

    setBusy(true);
    setMsg('');
    setErr(false);
    try {
      const data = await apiFetch(null, '/api/auth/login', {
        method: 'POST',
        body: { email, password },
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
          <h1 className="auth-title">Sign In</h1>
          <p className="auth-desc">Enter your email below to login to your account</p>
        </div>

        <form
          className="auth-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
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
            Login
          </button>
        </form>

        <p className="auth-footer">
          Don&apos;t have an account? <Link href="/register" className="link">Sign Up</Link>
        </p>
      </div>
    </div>
  );
}

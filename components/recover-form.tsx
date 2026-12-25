'use client';
import { useState, type FormEvent } from 'react';
import Turnstile from './turnstile';
import RecoveryCode from './recovery-code';
import { send } from '../lib/client';

export default function RecoverForm({ emailReset, siteKey }: { emailReset: boolean; siteKey?: string }) {
  const [attempt, setAttempt] = useState(0);
  const [sent, setSent] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      setCode((await send<{ recoveryCode: string }>('/api/auth/recover', Object.fromEntries(new FormData(event.currentTarget)))).recoveryCode);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  async function requestLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      setSent((await send<{ message: string }>('/api/auth/reset-request', Object.fromEntries(new FormData(event.currentTarget)))).message);
    } catch (e) {
      setSent((e as Error).message);
    }
    setAttempt((n) => n + 1);
    setBusy(false);
  }
  if (code) {
    return (
      <section className="panel narrow">
        <h1>Password reset</h1>
        <p>Your old code no longer works. Save this new one.</p>
        <RecoveryCode code={code} />
        <a className="button" href="/">Continue</a>
      </section>
    );
  }
  return (
    <section className="panel narrow">
      <h1>Reset password</h1>
      {emailReset && (
        <>
          <form method="post" onSubmit={requestLink}>
            <label>Account email<input name="email" type="email" required autoComplete="email" /></label>
            {siteKey && <Turnstile siteKey={siteKey} attempt={attempt} />}
            <button className="button" disabled={busy}>Email me a reset link</button>
            <p role="status">{sent}</p>
          </form>
          <h2>Or use your recovery code</h2>
        </>
      )}
      <form method="post" onSubmit={submit}>
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Recovery code<input name="code" required autoComplete="off" /></label>
        <label>New password<input name="password" type="password" required minLength={10} maxLength={200} autoComplete="new-password" /></label>
        <button className="button" disabled={busy}>Reset password</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

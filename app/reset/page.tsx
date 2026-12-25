'use client';
import { useState, type FormEvent } from 'react';
import RecoveryCode from '../../components/recovery-code';
import { useHashToken } from '../../components/use-hash-token';
import { send } from '../../lib/client';

export default function Reset() {
  const token = useHashToken();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      setCode((await send<{ recoveryCode: string }>('/api/auth/reset', { token, ...Object.fromEntries(new FormData(event.currentTarget)) })).recoveryCode);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  if (code) {
    return (
      <section className="panel narrow">
        <h1>Password changed</h1>
        <p>Save your new recovery code. The old one no longer works.</p>
        <RecoveryCode code={code} />
        <a className="button" href="/">Continue</a>
      </section>
    );
  }
  return (
    <section className="panel narrow">
      <h1>Choose a new password</h1>
      {token === '' ? <p>Open the link from your email.</p> : (
        <form method="post" onSubmit={submit}>
          <label>New password<input name="password" type="password" required minLength={10} maxLength={200} autoComplete="new-password" /></label>
          <button className="button" disabled={busy || !token}>Change password</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

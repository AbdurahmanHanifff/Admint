'use client';
import { useState, type FormEvent } from 'react';
import RecoveryCode from '../../components/recovery-code';
import { send } from '../../lib/client';

export default function Recover() {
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

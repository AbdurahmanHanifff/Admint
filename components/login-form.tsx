'use client';
import { useState, type FormEvent } from 'react';
import Turnstile from './turnstile';
import RecoveryCode from './recovery-code';
import { homeFor } from '../lib/rules';
import { send } from '../lib/client';

export default function LoginForm({ siteKey, startWithSignup }: { siteKey?: string; startWithSignup: boolean }) {
  const [attempt, setAttempt] = useState(0);
  const [signup, setSignup] = useState(startWithSignup);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState<{ code: string; next: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { role, recoveryCode } = await send<{ role: string; recoveryCode?: string }>(`/api/auth/${signup ? 'signup' : 'login'}`, Object.fromEntries(new FormData(event.currentTarget)));
      const next = homeFor(role);
      if (recoveryCode) setRecovery({ code: recoveryCode, next });
      else window.location.assign(next);
    } catch (e) {
      setError((e as Error).message);
      // A token works once.
      setAttempt((n) => n + 1);
      setBusy(false);
    }
  }

  if (recovery) {
    return (
      <section className="panel narrow">
        <h1>Save your recovery code</h1>
        <p>This is the only way to reset a forgotten password. It is shown once.</p>
        <RecoveryCode code={recovery.code} />
        <a className="button" href={recovery.next}>I saved it</a>
      </section>
    );
  }

  return (
    <section className="panel narrow">
      <h1>{signup ? 'Create account' : 'Sign in'}</h1>
      <form method="post" onSubmit={submit}>
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required minLength={signup ? 10 : 1} maxLength={200} autoComplete={signup ? 'new-password' : 'current-password'} /></label>
        {signup && <label>I am a<select name="role"><option value="viewer">Viewer</option><option value="advertiser">Advertiser</option></select></label>}
        {signup && siteKey && <Turnstile siteKey={siteKey} attempt={attempt} />}
        <button className="button" disabled={busy}>{signup ? 'Create account' : 'Sign in'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="link" onClick={() => { setSignup(!signup); setError(''); }}>
        {signup ? 'I already have an account' : 'Create a new account'}
      </button>
      {!signup && <p><a href="/recover">Forgot password?</a></p>}
      {signup && <p className="muted">See what we store in the <a href="/privacy">privacy notice</a>.</p>}
    </section>
  );
}

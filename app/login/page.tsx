'use client';
import { useState, type FormEvent } from 'react';
import { send } from '../../lib/client';

export default function Login() {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { role } = await send<{ role: string }>(`/api/auth/${signup ? 'signup' : 'login'}`, Object.fromEntries(new FormData(event.currentTarget)));
      window.location.assign(role === 'admin' ? '/admin' : role === 'advertiser' ? '/advertise' : '/earn');
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="panel narrow">
      <h1>{signup ? 'Create account' : 'Sign in'}</h1>
      <form method="post" onSubmit={submit}>
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required minLength={signup ? 10 : 1} maxLength={200} autoComplete={signup ? 'new-password' : 'current-password'} /></label>
        {signup && <label>I am a<select name="role"><option value="viewer">Viewer</option><option value="advertiser">Advertiser</option></select></label>}
        <button className="button" disabled={busy}>{signup ? 'Create account' : 'Sign in'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="link" onClick={() => { setSignup(!signup); setError(''); }}>
        {signup ? 'I already have an account' : 'Create a new account'}
      </button>
    </section>
  );
}

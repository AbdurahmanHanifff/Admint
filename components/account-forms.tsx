'use client';
import { useState, type FormEvent } from 'react';
import { send } from '../lib/client';

export default function AccountForms({ canClaimAdmin }: { canClaimAdmin: boolean }) {
  const [status, setStatus] = useState({ action: '', text: '' });
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const form = event.currentTarget;
    if (action === 'close' && !window.confirm('Close this account permanently?')) return;
    setStatus({ action, text: '' });
    setBusy(true);
    try {
      const result = await send<{ message?: string; recoveryCode?: string; closed?: boolean }>('/api/account', { action, ...Object.fromEntries(new FormData(form)) });
      form.reset();
      if (result.closed) window.location.assign('/');
      else if (action === 'admin') window.location.assign('/admin');
      else setStatus({ action, text: [result.message, result.recoveryCode && `New recovery code (save it now): ${result.recoveryCode}`].filter(Boolean).join(' ') || 'Done.' });
    } catch (e) {
      setStatus({ action, text: (e as Error).message });
    }
    setBusy(false);
  }
  const note = (action: string) => <p className="code" role="status">{status.action === action ? status.text : ''}</p>;
  const current = <label>Current password<input name="current" type="password" required autoComplete="current-password" /></label>;
  return (
    <>
      <section className="panel">
        <h2>Change password</h2>
        <form method="post" onSubmit={(e) => submit(e, 'password')}>
          {current}
          <label>New password<input name="password" type="password" required minLength={10} maxLength={200} autoComplete="new-password" /></label>
          <button className="button" disabled={busy}>Change password</button>
        </form>
        {note('password')}
      </section>
      <section className="panel">
        <h2>New recovery code</h2>
        <form method="post" onSubmit={(e) => submit(e, 'recovery')}>{current}<button className="button" disabled={busy}>Create code</button></form>
        {note('recovery')}
      </section>
      {canClaimAdmin && (
        <section className="panel">
          <h2>First-time admin setup</h2>
          <form method="post" onSubmit={(e) => submit(e, 'admin')}>
            {current}
            <label>Setup code<input name="code" required autoComplete="off" /></label>
            <button className="button" disabled={busy}>Make this account admin</button>
          </form>
        {note('admin')}
        </section>
      )}
      <section className="panel">
        <h2>Close account</h2>
        <p className="muted">Removes your email and wallets. Point and audit records are kept without them.</p>
        <form method="post" onSubmit={(e) => submit(e, 'close')}>{current}<button className="button secondary" disabled={busy}>Close account</button></form>
        {note('close')}
      </section>
    </>
  );
}

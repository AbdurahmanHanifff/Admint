'use client';
import { useState, type FormEvent } from 'react';
import { send } from '../lib/client';

export default function AccountForms({ canClaimAdmin, canCloseAccount }: { canClaimAdmin: boolean; canCloseAccount: boolean }) {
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
      else setStatus({ action, text: result.recoveryCode ? `New recovery code (save it now): ${result.recoveryCode}` : (result.message ?? 'Done.') });
    } catch (e) {
      setStatus({ action, text: (e as Error).message });
    }
    setBusy(false);
  }
  const note = (action: string) => <p className="code" role="status">{status.action === action ? status.text : ''}</p>;
  const current = <label>Current password<input name="current" type="password" required maxLength={200} autoComplete="current-password" /></label>;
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
        {canCloseAccount ? (
          <>
            <p className="muted">Closes sign-in, replaces your email with an invalid placeholder and removes wallets. Campaign, view, report, point and audit history remains linked to a pseudonymous closed-account ID.</p>
            <form method="post" onSubmit={(e) => submit(e, 'close')}>{current}<button className="button secondary" disabled={busy}>Close account</button></form>
            {note('close')}
          </>
        ) : <p className="muted">The last active administrator cannot close this account. Transfer moderation access before closing it.</p>}
      </section>
    </>
  );
}

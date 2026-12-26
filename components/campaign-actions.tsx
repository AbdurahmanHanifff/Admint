'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { send } from '../lib/client';

export default function CampaignActions({ id, name, revision, actions }: { id: string; name: string; revision?: number; actions: string[] }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState('');
  async function run(action: string, reason?: string) {
    setError('');
    setBusy(true);
    try {
      await send('/api/campaigns/status', { id, action, reason, revision });
      setAsking('');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  const label = (a: string) => (a === 'takedown' ? 'Take down' : a[0].toUpperCase() + a.slice(1));
  const needsReason = (a: string) => a === 'reject' || a === 'takedown';
  function submitReason(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason')).trim();
    if (reason) run(asking, reason);
  }
  return (
    <div className="actions">
      {asking ? (
        <form onSubmit={submitReason}>
          <label>Reason shown to the advertiser<textarea name="reason" required maxLength={200} rows={2} autoFocus /></label>
          <button className="button" disabled={busy}>Confirm {label(asking).toLowerCase()}</button>
          <button type="button" className="button secondary" onClick={() => setAsking('')}>Cancel</button>
        </form>
      ) : (
        actions.map((a) => <button key={a} disabled={busy} className={`button ${needsReason(a) || a === 'pause' || a === 'withdraw' || a === 'delete' ? 'secondary' : ''}`} onClick={() => { if (needsReason(a)) setAsking(a); else if (a !== 'delete' || confirm(`Delete ${name}? This cannot be undone.`)) run(a); }} aria-label={`${label(a)} ${name}`}>{label(a)}</button>)
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

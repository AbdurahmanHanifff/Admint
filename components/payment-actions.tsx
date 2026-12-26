'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { send } from '../lib/client';

const LABEL: Record<string, string> = { received: 'Mark received', reject: 'Reject', refund: 'Record refund' };

export default function PaymentActions({ id, reference, actions }: { id: string; reference: string; actions: string[] }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState('');
  async function run(action: string, reason?: string) {
    setError('');
    setBusy(true);
    try {
      await send('/api/payments/status', { id, action, reason });
      setAsking('');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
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
          <button className="button" disabled={busy}>Confirm {LABEL[asking].toLowerCase()}</button>
          <button type="button" className="button secondary" onClick={() => setAsking('')}>Cancel</button>
        </form>
      ) : (
        actions.map((a) => <button key={a} disabled={busy} className={`button ${a === 'received' ? '' : 'secondary'}`} onClick={() => (a === 'received' ? run(a) : setAsking(a))} aria-label={`${LABEL[a]} ${reference}`}>{LABEL[a]}</button>)
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

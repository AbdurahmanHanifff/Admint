'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '../lib/client';

export default function CampaignActions({ id, actions }: { id: string; actions: string[] }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(action: string) {
    setError('');
    let reason: string | undefined;
    if (action === 'reject' || action === 'takedown') {
      reason = window.prompt('Reason shown to the advertiser:')?.trim();
      if (!reason) return;
    }
    setBusy(true);
    try {
      await send('/api/campaigns/status', { id, action, reason });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <p>
      {actions.map((a) => <button key={a} disabled={busy} className={`button ${a === 'reject' || a === 'pause' || a === 'takedown' ? 'secondary' : ''}`} onClick={() => run(a)}>{a[0].toUpperCase() + a.slice(1)}</button>)}
      {error && <span className="error" role="alert"> {error}</span>}
    </p>
  );
}

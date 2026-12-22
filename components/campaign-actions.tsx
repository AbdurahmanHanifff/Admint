'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '../lib/client';

export default function CampaignActions({ id, actions }: { id: string; actions: string[] }) {
  const router = useRouter();
  const [error, setError] = useState('');
  async function run(action: string) {
    setError('');
    try {
      await send('/api/campaigns/status', { id, action });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <p>
      {actions.map((a) => <button key={a} className={`button ${a === 'reject' || a === 'pause' ? 'secondary' : ''}`} onClick={() => run(a)}>{a[0].toUpperCase() + a.slice(1)}</button>)}
      {error && <span className="error" role="alert"> {error}</span>}
    </p>
  );
}

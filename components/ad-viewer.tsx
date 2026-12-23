'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { send } from '../lib/client';

type Offer = { id: string; name: string; reward_points: number; duration_seconds: number };
type View = { viewId: string; campaignId: string; name: string; message: string; link: string | null; durationSeconds: number };

export default function AdViewer({ campaigns }: { campaigns: Offer[] }) {
  const router = useRouter();
  const [view, setView] = useState<View | null>(null);
  const [left, setLeft] = useState(0);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  // Keep one timer per active view instead of recreating an interval on every tick.
  // The server independently enforces the minimum duration and never trusts this countdown.
  useEffect(() => {
    if (!view) return;
    const timer = setInterval(() => {
      if (!document.hidden) setLeft((n) => Math.max(0, n - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [view]);

  async function start(campaignId: string) {
    setStatus('');
    setBusy(true);
    try {
      const next = await send<View>('/api/views/start', { campaignId });
      setView(next);
      setLeft(next.durationSeconds);
    } catch (e) {
      setStatus((e as Error).message);
    }
    setBusy(false);
  }

  async function report() {
    const reason = window.prompt('What is wrong with this ad?')?.trim();
    if (!view || !reason) return;
    try {
      await send('/api/campaigns/report', { id: view.campaignId, reason });
      setStatus('Thank you. An admin will review it.');
      setView(null);
    } catch (e) {
      setStatus((e as Error).message);
    }
  }

  async function claim() {
    if (!view) return;
    setBusy(true);
    try {
      const { points } = await send<{ points: number }>('/api/views/complete', { viewId: view.viewId });
      setStatus(`You earned ${points} test points.`);
      setView(null);
      router.refresh();
    } catch (e) {
      setStatus((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <section className="panel">
      <h2>{view ? `Sponsored: ${view.name}` : 'Available campaigns'}</h2>
      {view ? (
        <>
          <p className="ad">{view.message}</p>
          {view.link && <p><a href={view.link} target="_blank" rel="noopener noreferrer sponsored">Visit sponsor</a></p>}
          <button className="button" disabled={busy || left > 0} onClick={claim}>{left > 0 ? `Claim in ${left}s` : 'Claim points'}</button>{' '}
          <button className="button secondary" onClick={() => setView(null)}>Close</button>
          <p><button className="link" onClick={report}>Report this ad</button></p>
        </>
      ) : campaigns.length === 0 ? (
        <p className="muted">Nothing to watch right now. Check back later.</p>
      ) : (
        campaigns.map((c) => (
          <p key={c.id} className="row">
            <span><b>{c.name}</b> · {c.duration_seconds}s · +{c.reward_points}</span>
            <button className="button" disabled={busy} onClick={() => start(c.id)}>Watch</button>
          </p>
        ))
      )}
      <p role="status">{status}</p>
    </section>
  );
}

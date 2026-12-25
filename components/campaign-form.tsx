'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { send } from '../lib/client';

export type Draft = { id: string; name: string; message: string; link: string | null; duration_seconds: number; reward_points: number; view_limit: number };

export default function CampaignForm({ draft }: { draft?: Draft }) {
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    try {
      const fields = Object.fromEntries(new FormData(form));
      await send('/api/campaigns', {
        ...fields,
        durationSeconds: Number(fields.durationSeconds),
        rewardPoints: Number(fields.rewardPoints),
        viewLimit: Number(fields.viewLimit),
        id: draft?.id,
      });
      if (!draft) form.reset();
      setStatus(draft ? 'Changes saved.' : 'Draft saved. Submit it for review below.');
      router.refresh();
    } catch (e) {
      setStatus((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <form method="post" onSubmit={submit}>
      <label>Campaign name<input name="name" defaultValue={draft?.name} required maxLength={80} /></label>
      <label>Sponsored message<textarea name="message" defaultValue={draft?.message} required maxLength={500} rows={3} /></label>
      <label>Link (optional, https)<input name="link" defaultValue={draft?.link ?? ''} type="url" pattern="https://.*" maxLength={300} /></label>
      <label>Seconds to watch<input name="durationSeconds" type="number" min={5} max={120} defaultValue={draft?.duration_seconds ?? 15} required /></label>
      <label>Points per view<input name="rewardPoints" type="number" min={1} max={100} defaultValue={draft?.reward_points ?? 5} required /></label>
      <label>Maximum views<input name="viewLimit" type="number" min={1} max={100000} defaultValue={draft?.view_limit ?? 100} required /></label>
      <button className="button" disabled={busy}>Save draft</button>
      <p role="status">{status}</p>
    </form>
  );
}

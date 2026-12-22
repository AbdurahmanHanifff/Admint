'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { send } from '../lib/client';

export default function CampaignForm() {
  const router = useRouter();
  const [status, setStatus] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await send('/api/campaigns', Object.fromEntries(new FormData(form)));
      form.reset();
      setStatus('Draft saved. Submit it for review below.');
      router.refresh();
    } catch (e) {
      setStatus((e as Error).message);
    }
  }
  return (
    <form method="post" onSubmit={submit}>
      <label>Campaign name<input name="name" required maxLength={80} /></label>
      <label>Sponsored message<textarea name="message" required maxLength={500} rows={3} /></label>
      <label>Link (optional, https)<input name="link" type="url" pattern="https://.*" maxLength={300} /></label>
      <label>Seconds to watch<input name="durationSeconds" type="number" min={5} max={120} defaultValue={15} required /></label>
      <label>Points per view<input name="rewardPoints" type="number" min={1} max={100} defaultValue={5} required /></label>
      <label>Maximum views<input name="viewLimit" type="number" min={1} max={100000} defaultValue={100} required /></label>
      <button className="button">Save draft</button>
      <p role="status">{status}</p>
    </form>
  );
}

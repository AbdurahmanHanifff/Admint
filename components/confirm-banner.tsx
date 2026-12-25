'use client';
import { useState } from 'react';
import { send } from '../lib/client';

export default function ConfirmBanner() {
  const [note, setNote] = useState('');
  async function resend() {
    try {
      setNote((await send<{ message: string }>('/api/auth/resend')).message);
    } catch (e) {
      setNote((e as Error).message);
    }
  }
  return (
    <section className="panel">
      <p>Confirm your email to earn points or submit campaigns.</p>
      <button type="button" className="button secondary" onClick={resend}>Send the link again</button>
      <p role="status">{note}</p>
    </section>
  );
}

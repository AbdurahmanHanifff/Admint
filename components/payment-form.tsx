'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { send } from '../lib/client';

export default function PaymentForm() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError('');
    setBusy(true);
    try {
      await send('/api/payments', { amount: Number(data.get('amount')), reference: String(data.get('reference')) });
      form.reset();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <form onSubmit={submit}>
      <label>Amount (GY$)<input name="amount" type="number" min={1} max={100000000} required /></label>
      <label>Bank reference<input name="reference" maxLength={80} required /></label>
      <button className="button" disabled={busy}>Record payment</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useHashToken } from '../../components/use-hash-token';
import { send } from '../../lib/client';

export default function Verify() {
  const token = useHashToken();
  const [state, setState] = useState<{ done?: boolean; error?: string; busy?: boolean }>({});
  // A button, not an automatic call, so mail scanners that open links do not use it up.
  async function confirm() {
    setState({ busy: true });
    try {
      await send('/api/auth/verify', { token });
      setState({ done: true });
    } catch (e) {
      setState({ error: (e as Error).message });
    }
  }
  return (
    <section className="panel narrow">
      <h1>Confirm your email</h1>
      {state.done ? <><p role="status">Email confirmed.</p><Link className="button" href="/">Continue</Link></>
        : token === '' ? <p>Open the link from your email.</p>
        : <button className="button" disabled={!token || state.busy} onClick={confirm}>Confirm email</button>}
      {state.error && <p className="error" role="alert">{state.error}</p>}
    </section>
  );
}

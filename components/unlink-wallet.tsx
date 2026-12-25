'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '../lib/client';

export default function UnlinkWallet({ address }: { address: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function unlink() {
    if (!window.confirm('Remove this wallet from your AdMint account?')) return;
    setBusy(true);
    setError('');
    try {
      await send('/api/wallet/unlink', { address });
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not remove wallet.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="link" disabled={busy} onClick={unlink}>{busy ? 'Removing…' : 'Remove'}</button>
      {error && <span className="error" role="alert"> {error}</span>}
    </>
  );
}

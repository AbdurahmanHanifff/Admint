'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '../lib/client';
import { shortenAddress } from '../lib/wallet';

export default function UnlinkWallet({ address }: { address: string }) {
  const router = useRouter();
  const [error, setError] = useState('');
  async function unlink() {
    if (!window.confirm(`Remove ${shortenAddress(address)}?`)) return;
    setError('');
    try {
      await send('/api/wallet/unlink', { address });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <button className="link" onClick={unlink} aria-label={`Remove wallet ${shortenAddress(address)}`}>Remove</button>
      {error && <span className="error" role="alert"> {error}</span>}
    </>
  );
}

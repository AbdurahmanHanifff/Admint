'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '../lib/client';
import { isEvmAddress } from '../lib/wallet';

declare global {
  interface Window {
    ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
  }
}

const toHex = (value: string) => '0x' + Array.from(new TextEncoder().encode(value), (b) => b.toString(16).padStart(2, '0')).join('');

export default function WalletConnect() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function verify() {
    const provider = window.ethereum;
    if (!provider) return setMessage('No compatible browser wallet detected.');
    setBusy(true);
    try {
      const accounts = await provider.request({ method: 'eth_requestAccounts' });
      const address = Array.isArray(accounts) ? accounts[0] : '';
      const chainId = await provider.request({ method: 'eth_chainId' });
      if (typeof address !== 'string' || !isEvmAddress(address)) throw new Error('Wallet returned an invalid address.');
      const challenge = await send<{ challengeId: string; message: string }>('/api/wallet/challenge', { address, chainId });
      // A plain message signature: no transaction, approval or gas.
      const signature = await provider.request({ method: 'personal_sign', params: [toHex(challenge.message), address] });
      await send('/api/wallet/verify', { challengeId: challenge.challengeId, signature });
      setMessage('Wallet verified.');
      router.refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Cancelled or wallet request failed.');
    }
    setBusy(false);
  }

  return (
    <section className="panel">
      <h1>Verify a wallet</h1>
      <p className="muted">You will sign a message to prove the wallet is yours. AdMint never asks for seed phrases or private keys.</p>
      <button className="button" disabled={busy} onClick={verify}>Connect and sign</button>
      <p role="status" aria-live="polite">{message}</p>
    </section>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { EVM_NETWORKS, isEvmAddress, shortenAddress } from '../lib/wallet';

type Provider = {
  request: (args: { method: string }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
};

declare global {
  interface Window {
    ethereum?: Provider;
  }
}

export default function WalletConnect() {
  const [address, setAddress] = useState('');
  const [chain, setChain] = useState('');
  const [message, setMessage] = useState('Wallet not connected');

  useEffect(() => {
    const provider = window.ethereum;
    if (!provider?.on) return;

    const onAccountsChanged = (...args: unknown[]) => {
      const accounts = args[0];
      const nextAddress = Array.isArray(accounts) ? accounts[0] : '';
      if (typeof nextAddress === 'string' && isEvmAddress(nextAddress)) {
        setAddress(nextAddress);
        setMessage('Wallet account changed. Display only; ownership is not verified.');
      } else {
        setAddress('');
        setChain('');
        setMessage('Wallet disconnected or account access revoked.');
      }
    };

    const onChainChanged = (...args: unknown[]) => {
      const chainId = args[0];
      if (typeof chainId === 'string') {
        setChain(EVM_NETWORKS[chainId] ?? `Unsupported chain (${chainId})`);
        setMessage('Wallet network changed. No transaction was sent.');
      }
    };

    provider.on('accountsChanged', onAccountsChanged);
    provider.on('chainChanged', onChainChanged);

    return () => {
      provider.removeListener?.('accountsChanged', onAccountsChanged);
      provider.removeListener?.('chainChanged', onChainChanged);
    };
  }, []);

  async function connect() {
    try {
      const provider = window.ethereum;
      if (!provider) {
        setMessage('No compatible browser wallet detected.');
        return;
      }

      const accounts = await provider.request({ method: 'eth_requestAccounts' });
      const chainId = await provider.request({ method: 'eth_chainId' });
      const account = Array.isArray(accounts) ? accounts[0] : '';

      if (typeof account !== 'string' || !isEvmAddress(account)) {
        setMessage('Wallet returned an invalid EVM address.');
        return;
      }
      if (typeof chainId !== 'string') {
        setMessage('Wallet returned an invalid chain identifier.');
        return;
      }

      setAddress(account);
      setChain(EVM_NETWORKS[chainId] ?? `Unsupported chain (${chainId})`);
      setMessage('Connected for display only. Address ownership is not verified by AdMint.');
    } catch {
      setMessage('Connection cancelled or wallet request failed.');
    }
  }

  return (
    <section className="panel">
      <h2>Connect a browser wallet</h2>
      <p className="muted">Read-only EVM account detection. AdMint never asks for seed phrases or private keys.</p>
      <button className="button" onClick={connect}>Connect wallet</button>
      {address && <p><b>{shortenAddress(address)}</b> · {chain}</p>}
      <p role="status" aria-live="polite">{message}</p>
      <p className="muted">No signing, transaction, persistent linking or payouts. Disconnect/revoke site permissions in your wallet settings.</p>
    </section>
  );
}

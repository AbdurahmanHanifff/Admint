'use client';
import { useRouter } from 'next/navigation';
import { send } from '../lib/client';

export default function UnlinkWallet({ address }: { address: string }) {
  const router = useRouter();
  return <button className="link" onClick={() => send('/api/wallet/unlink', { address }).finally(() => router.refresh())}>Remove</button>;
}

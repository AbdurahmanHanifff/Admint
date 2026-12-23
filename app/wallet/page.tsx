import { redirect } from 'next/navigation';
import UnlinkWallet from '../../components/unlink-wallet';
import WalletConnect from '../../components/wallet-connect';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';
import { shortenAddress } from '../../lib/wallet';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Wallet' };

export default async function Wallet() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const { rows } = await db().query('SELECT address FROM wallets WHERE user_id=$1 ORDER BY verified_at DESC', [user.id]);
  return (
    <>
      <WalletConnect />
      <section className="panel">
        <h2>Verified wallets</h2>
        {rows.length === 0 ? <p className="muted">None yet.</p> : <ul>{rows.map((w) => <li key={w.address}>{shortenAddress(w.address)} <UnlinkWallet address={w.address} /></li>)}</ul>}
        <p className="muted">Payouts are disabled. A verified wallet does not entitle you to any money or tokens.</p>
      </section>
    </>
  );
}

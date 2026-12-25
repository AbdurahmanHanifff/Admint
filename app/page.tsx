import Link from 'next/link';
import { currentUser } from '../lib/auth';
import { homeFor } from '../lib/rules';

export default async function Home() {
  const user = await currentUser().catch(() => null);
  return (
    <>
      <section className="hero">
        <span className="pill">Test mode · No real money</span>
        <h1>Attention has value.<br />Make sponsored viewing transparent.</h1>
        <p className="muted">Advertisers publish sponsored messages. Viewers read them and collect test points, which cannot be redeemed.</p>
        <Link className="button" href={user ? homeFor(user.role) : '/login?new'}>{user ? 'Go to my dashboard' : 'Create an account'}</Link>
      </section>
      <div className="grid">
        <section className="panel"><h2>Viewers</h2><p>Read approved campaigns and see your test-point history.</p>{(!user || user.role === 'viewer') && <Link href="/earn">Start earning →</Link>}</section>
        <section className="panel"><h2>Advertisers</h2><p>Draft campaigns, set view limits and submit them for review.</p>{(!user || user.role === 'advertiser') && <Link href="/advertise">My campaigns →</Link>}</section>
        <section className="panel"><h2>Wallet</h2><p>Prove you control a wallet by signing a message. Nothing is sent or charged.</p><Link href="/wallet">Link a wallet →</Link></section>
      </div>
      <section className="panel">
        <h2>Safety notice</h2>
        <p>AdMint is not a live ad network or financial service. Payouts are disabled. Never share seed phrases or private keys.</p>
      </section>
    </>
  );
}

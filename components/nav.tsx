import Link from 'next/link';
import { currentUser } from '../lib/auth';
import SignOut from './sign-out';

export default async function Nav() {
  const user = await currentUser().catch(() => null);
  return (
    <header className="nav">
      <Link className="brand" href="/">AdMint</Link>
      <nav>
        {user?.role === 'viewer' && <Link href="/earn">Earn</Link>}
        {user?.role === 'advertiser' && <Link href="/advertise">My campaigns</Link>}
        {user?.role === 'admin' && <Link href="/admin">Review queue</Link>}
        {user ? <><Link href="/wallet">Wallet</Link><Link href="/account">Account</Link><SignOut /></> : <Link href="/login">Sign in</Link>}
      </nav>
    </header>
  );
}

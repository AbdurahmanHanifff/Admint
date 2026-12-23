import Link from 'next/link';
import { currentUser } from '../lib/auth';
import NavLink from './nav-link';
import SignOut from './sign-out';

export default async function Nav() {
  const user = await currentUser().catch(() => null);
  return (
    <header className="nav">
      <Link className="brand" href="/">AdMint</Link>
      <nav aria-label="Main">
        {user?.role === 'viewer' && <NavLink href="/earn">Earn</NavLink>}
        {user?.role === 'advertiser' && <NavLink href="/advertise">My campaigns</NavLink>}
        {user?.role === 'admin' && <NavLink href="/admin">Review queue</NavLink>}
        {user ? <><NavLink href="/wallet">Wallet</NavLink><NavLink href="/account">Account</NavLink><SignOut /></> : <NavLink href="/login">Sign in</NavLink>}
      </nav>
    </header>
  );
}

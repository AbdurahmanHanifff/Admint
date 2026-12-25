import { redirect } from 'next/navigation';
import AccountForms from '../../components/account-forms';
import ConfirmBanner from '../../components/confirm-banner';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';
import { mailEnabled } from '../../lib/mail';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Account' };

export default async function Account() {
  const user = await currentUser();
  if (!user) redirect('/login');
  // Only an admin can be the last admin, so other accounts skip the count.
  const onlyAdmin = user.role === 'admin' && (await db().query("SELECT count(*)::int AS total FROM users WHERE role='admin' AND closed_at IS NULL")).rows[0].total <= 1;
  return (
    <div className="narrow">
      <h1>Account</h1>
      {mailEnabled() && !user.verified && <ConfirmBanner />}
      <p>{user.email} · {user.role}</p>
      <AccountForms canCloseAccount={!onlyAdmin} />
    </div>
  );
}

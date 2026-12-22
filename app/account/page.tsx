import { redirect } from 'next/navigation';
import AccountForms from '../../components/account-forms';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';

export const dynamic = 'force-dynamic';

export default async function Account() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const admin = await db().query("SELECT 1 FROM users WHERE role='admin' AND closed_at IS NULL");
  return (
    <div className="narrow">
      <h1>Account</h1>
      <p>{user.email} · {user.role}</p>
      <AccountForms canClaimAdmin={!admin.rowCount && Boolean(process.env.ADMIN_SETUP_CODE)} />
    </div>
  );
}

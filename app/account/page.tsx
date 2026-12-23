import { redirect } from 'next/navigation';
import AccountForms from '../../components/account-forms';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';

export const dynamic = 'force-dynamic';

export default async function Account() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const admins = await db().query("SELECT count(*)::int AS total FROM users WHERE role='admin' AND closed_at IS NULL");
  const activeAdmins = admins.rows[0].total as number;
  return (
    <div className="narrow">
      <h1>Account</h1>
      <p>{user.email} · {user.role}</p>
      <AccountForms canClaimAdmin={activeAdmins === 0 && Boolean(process.env.ADMIN_SETUP_CODE)} canCloseAccount={user.role !== 'admin' || activeAdmins > 1} />
    </div>
  );
}

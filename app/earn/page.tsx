import { redirect } from 'next/navigation';
import AdViewer from '../../components/ad-viewer';
import ConfirmBanner from '../../components/confirm-banner';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';
import { mailEnabled } from '../../lib/mail';
import { DAILY_VIEW_CAP } from '../../lib/rules';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Earn' };

export default async function Earn() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'viewer') return <section className="panel"><h1>Viewer accounts only</h1><p>Sign in with a viewer account to earn test points.</p></section>;
  const [balance, today, available, history] = await Promise.all([
    db().query('SELECT coalesce(sum(points),0)::int AS total FROM point_ledger WHERE user_id=$1', [user.id]),
    db().query("SELECT count(*)::int AS n FROM ad_views WHERE user_id=$1 AND view_day=(now() AT TIME ZONE 'utc')::date AND completed_at IS NOT NULL", [user.id]),
    db().query(
      `SELECT c.id, c.name, c.reward_points, c.duration_seconds FROM campaigns c
       WHERE c.status='approved' AND c.views_used < c.view_limit AND NOT EXISTS (
         SELECT 1 FROM ad_views v WHERE v.campaign_id=c.id AND v.user_id=$1 AND v.completed_at IS NOT NULL AND v.view_day=(now() AT TIME ZONE 'utc')::date)
       ORDER BY c.approved_at DESC LIMIT 50`,
      [user.id],
    ),
    db().query(
      `SELECT l.id, l.points, l.created_at, c.name FROM point_ledger l JOIN ad_views v ON v.id=l.view_id JOIN campaigns c ON c.id=v.campaign_id
       WHERE l.user_id=$1 ORDER BY l.created_at DESC LIMIT 20`,
      [user.id],
    ),
  ]);
  return (
    <>
      {mailEnabled() && !user.verified && <ConfirmBanner />}
      <section className="panel">
        <span className="pill">Not money · Not redeemable</span>
        <h1 className="stat">{balance.rows[0].total} test points</h1>
        <p className="muted">{today.rows[0].n} of {DAILY_VIEW_CAP} views used today, once per campaign. The day restarts at midnight UTC.</p>
      </section>
      <AdViewer campaigns={available.rows} limitReached={today.rows[0].n >= DAILY_VIEW_CAP} />
      <section className="panel">
        <h2>History</h2>
        {history.rows.length === 0 ? <p className="muted">No views yet.</p> : (
          <ul>{history.rows.map((row) => <li key={row.id}>+{row.points} · {row.name} · {row.created_at.toISOString().slice(0, 10)}</li>)}</ul>
        )}
      </section>
    </>
  );
}

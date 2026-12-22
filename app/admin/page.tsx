import { notFound, redirect } from 'next/navigation';
import CampaignActions from '../../components/campaign-actions';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') notFound();
  const { rows } = await db().query(
    `SELECT c.id, c.name, c.message, c.link, c.duration_seconds, c.reward_points, c.view_limit, u.email
     FROM campaigns c JOIN users u ON u.id=c.owner_id WHERE c.status='review' ORDER BY c.created_at LIMIT 100`,
  );
  const live = await db().query(
    `SELECT c.id, c.name, c.message, c.status, c.views_used, c.view_limit FROM campaigns c
     WHERE c.status IN ('approved','paused') ORDER BY c.approved_at DESC LIMIT 100`,
  );
  return (
    <>
    <section className="panel">
      <h1>Review queue</h1>
      {rows.length === 0 && <p className="muted">Nothing waiting for review.</p>}
      {rows.map((c) => (
        <article key={c.id} className="item">
          <b>{c.name}</b> · {c.email}
          <p className="ad">{c.message}</p>
          <p className="muted">{c.link ?? 'No link'} · {c.duration_seconds}s · {c.reward_points} points · {c.view_limit} views</p>
          <CampaignActions id={c.id} actions={['approve', 'reject']} />
        </article>
      ))}
    </section>
    <section className="panel">
      <h2>Live and paused</h2>
      {live.rows.length === 0 && <p className="muted">No live campaigns.</p>}
      {live.rows.map((c) => (
        <article key={c.id} className="item">
          <b>{c.name}</b> <span className="pill">{c.status}</span>
          <p className="ad">{c.message}</p>
          <p className="muted">{c.views_used} of {c.view_limit} views</p>
          <CampaignActions id={c.id} actions={['takedown']} />
        </article>
      ))}
    </section>
    </>
  );
}

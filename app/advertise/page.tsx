import { redirect } from 'next/navigation';
import CampaignActions from '../../components/campaign-actions';
import CampaignForm, { type Draft } from '../../components/campaign-form';
import ConfirmBanner from '../../components/confirm-banner';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';
import { mailEnabled } from '../../lib/mail';

export const dynamic = 'force-dynamic';

const NEXT: Record<string, string[]> = { draft: ['submit'], review: ['withdraw'], approved: ['pause'], paused: ['resume'], rejected: ['revise'] };

export const metadata = { title: 'My campaigns' };

export default async function Advertise() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'advertiser') return <section className="panel"><h1>Advertiser accounts only</h1><p>Sign in with an advertiser account to manage campaigns.</p></section>;
  const { rows } = await db().query(
    "SELECT id, name, message, link, duration_seconds, status, review_note, views_used, view_limit, reward_points FROM campaigns WHERE owner_id=$1 ORDER BY status IN ('approved','paused','review') DESC, created_at DESC LIMIT 100",
    [user.id],
  );
  return (
    <>
      {mailEnabled() && !user.verified && <ConfirmBanner />}
      <section className="panel narrow"><h1>New campaign</h1><p className="muted">Test mode: nothing is billed.</p><CampaignForm /></section>
      <section className="panel">
        <h2>My campaigns</h2>
        {rows.length === 0 && <p className="muted">No campaigns yet.</p>}
        {rows.map((c) => (
          <article key={c.id} className="item">
            <b>{c.name}</b> <span className="pill">{c.views_used >= c.view_limit && (c.status === 'approved' || c.status === 'paused') ? 'completed' : c.status}</span>
            <p className="muted">{c.views_used} of {c.view_limit} views · {c.reward_points} points each</p>
            <p className="ad">{c.message}</p>
            {(c.status === 'rejected' || c.status === 'draft') && c.review_note && <p className="error">{c.status === 'draft' ? 'Rejected before: ' : 'Rejected: '}{c.review_note}</p>}
            <progress value={c.views_used} max={c.view_limit} aria-label={`Views used for ${c.name}`} />
            {c.status === 'draft' && <details><summary>Edit</summary><CampaignForm draft={c as Draft} /></details>}
            <CampaignActions id={c.id} name={c.name} actions={c.views_used >= c.view_limit ? [] : (NEXT[c.status] ?? [])} />
          </article>
        ))}
      </section>
    </>
  );
}

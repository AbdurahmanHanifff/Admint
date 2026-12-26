import { notFound, redirect } from 'next/navigation';
import CampaignActions from '../../components/campaign-actions';
import PaymentActions from '../../components/payment-actions';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Review queue' };

export default async function Admin() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') notFound();
  const [payments, { rows }, live, activity] = await Promise.all([db().query(
    `SELECT p.id, p.amount_gyd, p.reference, p.status, u.email FROM sponsor_payments p JOIN users u ON u.id=p.owner_id
     WHERE p.status IN ('pending','received')
     ORDER BY p.status='pending' DESC, CASE WHEN p.status='pending' THEN p.created_at END, p.created_at DESC LIMIT 500`,
  ), db().query(
    `SELECT c.id, c.name, c.message, c.link, c.duration_seconds, c.reward_points, c.view_limit, c.revision, u.email
     FROM campaigns c JOIN users u ON u.id=c.owner_id WHERE c.status='review' ORDER BY coalesce(c.submitted_at, c.created_at) LIMIT 100`,
  ), db().query(
    `SELECT c.id, c.name, c.message, c.status, c.views_used, c.view_limit,
            (SELECT count(*)::int FROM campaign_reports r WHERE r.campaign_id=c.id) AS reports,
            (SELECT count(*)::int FROM campaign_reports r WHERE r.campaign_id=c.id AND r.created_at < c.submitted_at) AS earlier,
            (SELECT string_agg(r.reason, ' | ') FROM (SELECT reason FROM campaign_reports WHERE campaign_id=c.id ORDER BY created_at DESC LIMIT 5) r) AS reasons
     FROM campaigns c
     WHERE c.status IN ('approved','paused') ORDER BY (SELECT count(*) FROM campaign_reports r WHERE r.campaign_id=c.id AND r.created_at >= c.submitted_at) DESC,
       reports DESC, c.approved_at DESC LIMIT 100`,
  ), db().query(
    `SELECT a.id, a.action, a.created_at, u.email, c.name FROM audit_events a
     JOIN users u ON u.id=a.actor_id LEFT JOIN campaigns c ON c.id=a.target_id ORDER BY a.id DESC LIMIT 30`,
  )]);
  return (
    <>
    <section className="panel">
      <h1>Review queue</h1>
      {rows.length === 0 && <p className="muted">Nothing waiting for review.</p>}
      {rows.map((c) => (
        <article key={c.id} className="item">
          <b>{c.name}</b> · {c.email}
          <p className="ad">{c.message}</p>
          <p className="muted">{c.link ? <a href={c.link} target="_blank" rel="noopener noreferrer">{c.link}</a> : 'No link'} · {c.duration_seconds}s · {c.reward_points} points · {c.view_limit} views</p>
          <CampaignActions id={c.id} name={c.name} revision={c.revision} actions={['approve', 'reject']} />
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
          {c.reports > 0 && <p className="error">{c.reports} report(s): {c.reasons}</p>}
          {c.earlier > 0 && <p className="muted">{c.earlier} of these were first sent before the latest submission.</p>}
          <CampaignActions id={c.id} name={c.name} actions={['takedown']} />
        </article>
      ))}
    </section>
    <section className="panel">
      <h2>Payments</h2>
      <p className="muted">Practice records only. Mark a payment received only after you find it on the bank statement.</p>
      {payments.rows.length === 0 && <p className="muted">No payments recorded.</p>}
      {payments.rows.map((p) => (
        <article key={p.id} className="item">
          <b>GY${p.amount_gyd.toLocaleString('en-US')}</b> · {p.reference} · {p.email} <span className="pill">{p.status}</span>
          <PaymentActions id={p.id} reference={p.reference} actions={p.status === 'pending' ? ['received', 'reject'] : ['refund']} />
        </article>
      ))}
    </section>
    <section className="panel">
      <h2>Recent activity</h2>
      {activity.rows.length === 0 ? <p className="muted">Nothing yet.</p> : (
        <ul>{activity.rows.map((a) => <li key={a.id}>{a.created_at.toISOString().slice(0, 16).replace('T', ' ')} UTC · {a.email} · {a.action}{a.name ? ` · ${a.name}` : ''}</li>)}</ul>
      )}
    </section>
    </>
  );
}

export const metadata = { title: 'Privacy' };

export default function Privacy() {
  return (
    <section className="panel">
      <h1>Privacy notice (test version)</h1>
      <p>This is a test service. Do not enter information you would not want stored.</p>
      <h2>What is stored</h2>
      <ul>
        <li>Your email, and a hash of your password and recovery code. If email links are switched on, your address is sent to our email provider (Resend) to deliver them.</li>
        <li>Campaigns you create, ads you view and test points</li>
        <li>For advertisers, the amount and bank reference of payments you record</li>
        <li>Wallet addresses you verify, and reports you make about ads</li>
        <li>A sign-in cookie, and short-lived rate-limit counters keyed by HMAC-protected account, email, and IP identifiers. Raw email and IP values are not stored as rate-limit keys.</li>
      </ul>
      <p>If the human check is switched on, Cloudflare Turnstile receives technical information about your browser and address when you sign up or ask for a reset link.</p>
      <h2>What is not done</h2>
      <p>No advertising trackers, no sale of data, no money moved through this app, and no private keys or seed phrases.</p>
      <h2>Removing your data</h2>
      <p>Close your account on the Account page. Your email is replaced with an invalid placeholder, sessions and pending wallet challenges are deleted, and verified wallets are removed. Campaign submissions and their moderation history, ad-view records, campaign reports, test-point ledger entries and audit events are retained and remain linked to the closed-account UUID. Payment records are retained too. These records are pseudonymized, not anonymous; the prototype does not currently perform full erasure or have an automated deletion schedule for historical records.</p>
    </section>
  );
}

export default function Privacy() {
  return (
    <section className="panel">
      <h1>Privacy notice (test version)</h1>
      <p>This is a test service. Do not enter information you would not want stored.</p>
      <h2>What is stored</h2>
      <ul>
        <li>Your email, and a hash of your password and recovery code</li>
        <li>Campaigns you create, ads you view and test points</li>
        <li>Wallet addresses you verify, and reports you make about ads</li>
        <li>A sign-in cookie, and short-lived rate-limit counters keyed by HMAC-protected account, email, and IP identifiers. Raw email and IP values are not stored as rate-limit keys.</li>
      </ul>
      <h2>What is not done</h2>
      <p>No advertising trackers, no sale of data, no payments, and no private keys or seed phrases.</p>
      <h2>Removing your data</h2>
      <p>Close your account on the Account page. Your email is replaced with an invalid placeholder and your wallets are removed. Pseudonymized point and audit records remain linked to the closed-account UUID so the reward and audit history stays consistent; this is not full erasure of historical records.</p>
    </section>
  );
}

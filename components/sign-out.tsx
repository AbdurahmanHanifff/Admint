'use client';
import { send } from '../lib/client';

export default function SignOut() {
  async function signOut() {
    try {
      await send('/api/auth/logout');
    } catch {
      // The server clears the browser cookie even when session revocation fails.
    } finally {
      window.location.assign('/');
    }
  }
  return <button className="link" onClick={signOut}>Sign out</button>;
}

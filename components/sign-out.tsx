'use client';
import { send } from '../lib/client';

export default function SignOut() {
  return <button className="link" onClick={() => send('/api/auth/logout').finally(() => window.location.assign('/'))}>Sign out</button>;
}

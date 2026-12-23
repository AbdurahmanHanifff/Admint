'use client';
import { useState } from 'react';
import { send } from '../lib/client';

export default function SignOut() {
  const [failed, setFailed] = useState(false);
  async function signOut() {
    setFailed(false);
    try {
      await send('/api/auth/logout');
      window.location.assign('/');
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <button className="link" onClick={signOut}>Sign out</button>
      {failed && <span role="alert"> Still signed in. Try again.</span>}
    </>
  );
}

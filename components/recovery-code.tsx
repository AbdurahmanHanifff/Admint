'use client';
import { useState } from 'react';

export default function RecoveryCode({ code }: { code: string }) {
  const [note, setNote] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setNote('Copied.');
    } catch {
      setNote('Could not copy. Select the code and copy it.');
    }
  }
  return (
    <>
      <p className="code">{code}</p>
      <p><button type="button" className="button secondary" onClick={copy}>Copy code</button> <span role="status">{note}</span></p>
    </>
  );
}

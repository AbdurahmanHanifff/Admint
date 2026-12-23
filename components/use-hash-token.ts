'use client';
import { useEffect, useState } from 'react';

/** Reads the token after "#" and removes it from the address bar. */
export function useHashToken() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    const value = window.location.hash.slice(1);
    if (value) window.history.replaceState(null, '', window.location.pathname);
    setToken((previous) => previous || value);
  }, []);
  return token;
}

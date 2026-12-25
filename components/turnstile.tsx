'use client';
import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, options: { sitekey: string }) => string; remove: (id: string) => void };
  }
}

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Adds a hidden "cf-turnstile-response" field to the surrounding form. Change `attempt` for a fresh token. */
export default function Turnstile({ siteKey, attempt }: { siteKey: string; attempt: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id: string | undefined;
    const render = () => {
      if (box.current && window.turnstile && id === undefined) id = window.turnstile.render(box.current, { sitekey: siteKey });
    };
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = SRC;
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    render();
    return () => {
      script.removeEventListener('load', render);
      if (id !== undefined) window.turnstile?.remove(id);
    };
  }, [siteKey, attempt]);
  return <div ref={box} />;
}

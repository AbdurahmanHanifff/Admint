'use client';
import { useRouter } from 'next/navigation';
import { startTransition } from 'react';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  // reset() alone redraws the failed server result; refresh() asks the server again.
  const retry = () => startTransition(() => { router.refresh(); reset(); });
  return (
    <section className="panel narrow">
      <h1>Something went wrong</h1>
      <p>The service could not finish that. Your points are safe.</p>
      <button className="button" onClick={retry}>Try again</button>
    </section>
  );
}

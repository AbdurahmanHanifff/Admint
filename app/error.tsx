'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="panel narrow">
      <h1>Something went wrong</h1>
      <p>The service could not finish that. Your points are safe.</p>
      <button className="button" onClick={reset}>Try again</button>
    </section>
  );
}

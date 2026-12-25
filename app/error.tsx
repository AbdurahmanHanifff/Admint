'use client';

// retry() fetches the page again; reset() would only redraw the same failed result.
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <section className="panel narrow">
      <h1>Something went wrong</h1>
      <p>The service could not finish that. Your points are safe.</p>
      <button className="button" onClick={() => retry()}>Try again</button>
    </section>
  );
}

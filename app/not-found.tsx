import Link from 'next/link';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <section className="panel narrow">
      <h1>Page not found</h1>
      <Link href="/">Back to the start</Link>
    </section>
  );
}

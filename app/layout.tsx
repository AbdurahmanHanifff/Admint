import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Nav from '../components/nav';
import './globals.css';

// Rendered per request so every page's scripts carry that request's security nonce.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: { default: 'AdMint — Sponsored rewards, test mode', template: '%s · AdMint' },
  description: 'Watch sponsored messages and collect non-redeemable test points. No real money or crypto payouts.',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#content">Skip to content</a>
        <Nav />
        <main id="content">{children}</main>
        <footer className="footer">AdMint · Test mode · Points have no cash value · <a href="/privacy">Privacy</a></footer>
      </body>
    </html>
  );
}

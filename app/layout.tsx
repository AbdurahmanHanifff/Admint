import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Nav from '../components/nav';
import './globals.css';

export const metadata: Metadata = {
  title: 'AdMint — Sponsored rewards, test mode',
  description: 'Watch sponsored messages and collect non-redeemable test points. No real money or crypto payouts.',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main>{children}</main>
        <footer className="footer">AdMint · Test mode · Points have no cash value · <a href="/privacy">Privacy</a></footer>
      </body>
    </html>
  );
}

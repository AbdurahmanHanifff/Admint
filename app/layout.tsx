import type { Metadata, ReactNode } from 'react';
import './globals.css';
export const metadata: Metadata = { title: 'AdMint — Sponsored rewards prototype', description: 'A demo marketplace concept connecting advertisers and viewers. No real ads, earnings or crypto payouts.' };
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }

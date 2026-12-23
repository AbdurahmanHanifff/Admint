import { NextResponse } from 'next/server';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const database = await db().query('SELECT 1 FROM users LIMIT 1').then(
    () => true,
    (error: Error & { code?: string }) => {
      // Keep health output and logs free of database URLs, hostnames, and driver messages.
      console.error('health: database check failed', error.code ?? 'unknown');
      return false;
    },
  );
  return NextResponse.json(
    {
      status: database ? 'prototype' : 'unavailable',
      app: 'AdMint',
      mode: 'test',
      database,
      liveAds: false,
      realRewards: false,
      payouts: false,
      productionReady: false,
      readiness: 'not_ready',
    },
    { status: database ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}

import { NextResponse } from 'next/server';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const database = await db().query('SELECT 1 FROM users LIMIT 1').then(
    () => true,
    (error: Error & { code?: string }) => {
      console.error('health: database check failed', error.code, error.message);
      return false;
    },
  );
  return NextResponse.json(
    {
      status: 'prototype',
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

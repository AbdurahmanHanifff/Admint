import { NextResponse } from 'next/server';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const database = await db().query('SELECT 1 FROM users LIMIT 1').then(() => true, () => false);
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
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

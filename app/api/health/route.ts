import { NextResponse } from 'next/server';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  let database = false;
  try {
    await db().query('SELECT id FROM users LIMIT 1');
    database = true;
  } catch (error) {
    const detail = error as Error & { code?: string };
    // Log only a stable error code/name; never expose connection details in logs or responses.
    console.error('health: database check failed', detail.code ?? detail.name ?? 'unknown');
  }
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
    {
      status: database ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}

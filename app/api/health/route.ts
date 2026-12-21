import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {
      status: 'prototype',
      app: 'AdMint',
      mode: 'demo',
      liveAds: false,
      realRewards: false,
      walletOwnershipVerified: false,
      payouts: false,
      productionReady: false,
      readiness: 'not_ready',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
export async function GET(){return NextResponse.json({status:'ok',app:'AdMint',mode:'prototype',liveAds:false,realRewards:false,walletOwnershipVerified:false,payouts:false,productionReady:false},{headers:{'Cache-Control':'no-store'}})}

import { connection, NextResponse } from 'next/server';

import { getSinglePrices } from '@/services/sanity';

export async function GET() {
  await connection();
  const prices = await getSinglePrices();
  return NextResponse.json({ prices });
}

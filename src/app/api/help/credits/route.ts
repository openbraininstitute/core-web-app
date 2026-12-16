import { connection, NextResponse } from 'next/server';

import { getCreditsPacks } from '@/services/sanity';

export async function GET() {
  await connection();
  const creditsPacks = await getCreditsPacks();
  return NextResponse.json({ creditsPacks });
}

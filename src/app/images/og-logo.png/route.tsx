import { ImageResponse } from 'next/og';

import ObiLogo from '@/components/logo/obi-logo';

const SIZE = 256;

export function GET() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f2a6b',
        color: 'white',
      }}
    >
      <ObiLogo />
    </div>,
    {
      width: SIZE,
      height: SIZE,
      headers: { 'Cache-Control': 'public, max-age=86400, immutable' },
    }
  );
}

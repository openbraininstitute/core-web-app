import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import RootPage from '@/app/page';
import { InviteErrorCodes } from '@/types/virtual-lab/invites';

vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('@/ui/segments/landing/brains-landing', () => ({ BrainsLanding: () => null }));
vi.mock('@/ui/segments/landing/landing-first-paint', () => ({ LandingFirstPaint: () => null }));
vi.mock('@/ui/segments/landing/metadata/metadata', () => ({ generateWebsiteMetadata: vi.fn() }));

it('shows the invite error when the URL carries an errorcode', async () => {
  render(
    await RootPage({
      searchParams: Promise.resolve({ errorcode: `${InviteErrorCodes.TOKEN_EXPIRED}` }),
    })
  );

  expect(await screen.findByText('Invitation expired')).toBeInTheDocument();
});

it('shows no invite error without an errorcode', async () => {
  render(await RootPage({ searchParams: Promise.resolve({}) }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('describes the Open Brain Institute in Lausanne as JSON-LD', async () => {
  const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));

  const script = container.querySelector('script[type="application/ld+json"]');
  const jsonLd = JSON.parse(script?.textContent ?? '{}');

  expect(jsonLd).toMatchObject({
    '@type': 'ResearchOrganization',
    name: 'Open Brain Institute',
    url: 'https://www.openbraininstitute.org',
    address: { addressLocality: 'Lausanne', addressCountry: 'CH' },
    location: { '@type': 'Place', hasMap: expect.stringContaining('maps.google.com') },
  });
  expect(jsonLd.sameAs).toEqual(
    expect.arrayContaining([
      'https://x.com/OpenBrainInst',
      'https://www.instagram.com/openbraininstitute/',
    ])
  );
});

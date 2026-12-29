import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { IDataNav } from '@/ui/segments/explore/data-nav-context';

const page = vi.hoisted(() => ({ path: '/logbook' }));

vi.mock('next/navigation', () => ({ usePathname: () => page.path }));
vi.mock('@/ui/segments/explore/helpers', () => ({
  getEntityTypeFromUrlOnEntityScope: (path: string) => path.split('/entity/')[1] ?? null,
}));
vi.mock('@/ui/segments/explore/entity-link-count', () => ({
  EntityLinkCount: () => <p>list of data types</p>,
}));
vi.mock('@/ui/segments/explore/upload-data-button', () => ({
  UploadDataButton: () => <p>upload</p>,
}));
vi.mock('@/ui/segments/explore/mini-atlas', () => ({ MiniAtlas: () => <p>small brain</p> }));
vi.mock('@/features/brain-region-hierarchy/components/region-banner', () => ({
  SpeciesBanner: () => <p>species</p>,
}));
vi.mock('@/features/brain-region-hierarchy', () => ({
  BrainRegionHierarchy: ({ onOpenChange }: { onOpenChange?: (isOpen: boolean) => void }) => (
    <button type="button" onClick={() => onOpenChange?.(true)}>
      region field
    </button>
  ),
}));

import { DataNavContext } from '@/ui/segments/explore/data-nav-context';
import { EntityLeftMenu } from '@/ui/segments/explore/entity-left-menu';

function Menu({ nav }: { nav?: IDataNav }) {
  const [isChoosingRegion, setIsChoosingRegion] = useState(false);
  return (
    <DataNavContext value={nav ?? null}>
      <EntityLeftMenu
        isChoosingRegion={isChoosingRegion}
        onChoosingRegionChange={setIsChoosingRegion}
      />
    </DataNavContext>
  );
}

describe('EntityLeftMenu', () => {
  beforeEach(() => {
    page.path = '/logbook';
  });

  it('gives a picker the region field, which takes the room of the data types while in use', () => {
    render(<Menu nav={{} as IDataNav} />);
    expect(screen.queryByText('small brain')).not.toBeInTheDocument();
    expect(screen.getByText('upload')).toBeInTheDocument();
    expect(screen.getByTestId('data-types')).not.toHaveAttribute('inert');

    fireEvent.click(screen.getByText('region field'));
    expect(screen.getByTestId('data-types')).toHaveAttribute('inert');
  });

  it('has the small brain beside a table', () => {
    page.path = '/data/entity/cell-morphology';
    render(<Menu />);
    expect(screen.getByText('small brain')).toBeInTheDocument();
    expect(screen.queryByText('upload')).not.toBeInTheDocument();
  });

  it('has only the species beside the big brain, which has the region field', () => {
    page.path = '/data';
    render(<Menu />);
    expect(screen.getByText('species')).toBeInTheDocument();
    expect(screen.queryByText('region field')).not.toBeInTheDocument();
    expect(screen.getByText('upload')).toBeInTheDocument();
  });
});

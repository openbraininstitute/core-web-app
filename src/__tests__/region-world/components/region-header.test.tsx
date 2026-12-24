import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { pointedRegionAtom } from '@/features/brain-atlas-viewer/atoms';
import { RegionHeader } from '@/features/region-world/components/region-header';

import type { IRegionNode } from '@/features/brain-atlas-viewer/types';

function region(id: string, children: IRegionNode[] = []): IRegionNode {
  return { id, name: id, acronym: id, color: '#ff0000', annotation: 0, children };
}

function show() {
  const store = createStore();
  const onTravel = vi.fn();
  const view = render(
    <Provider store={store}>
      <RegionHeader
        region={region('cortex', [region('frontal lobe'), region('insula')])}
        path={[]}
        facts={[]}
        onLeave={vi.fn()}
        onTravel={onTravel}
      />
    </Provider>
  );
  return { ...view, onTravel, pointed: () => store.get(pointedRegionAtom) };
}

const chip = (name: string) => screen.getByRole('button', { name });

describe('RegionHeader', () => {
  it('points at the region under the mouse, until the mouse leaves', () => {
    const { pointed } = show();

    fireEvent.pointerEnter(chip('frontal lobe'), { pointerType: 'mouse' });
    expect(pointed()).toBe('frontal lobe');

    fireEvent.pointerLeave(chip('frontal lobe'));
    expect(pointed()).toBeNull();
  });

  it('points at the region that has the keyboard focus', () => {
    const { pointed } = show();

    fireEvent.focus(chip('insula'));
    expect(pointed()).toBe('insula');

    fireEvent.blur(chip('insula'));
    expect(pointed()).toBeNull();
  });

  it('lets go of the region when the list goes away', () => {
    const { pointed, unmount } = show();
    fireEvent.pointerEnter(chip('insula'), { pointerType: 'mouse' });

    unmount();

    expect(pointed()).toBeNull();
  });
});

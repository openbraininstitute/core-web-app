import { act, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { pointedRegionAtom, regionUnderMouseAtom } from '@/features/brain-atlas-viewer/atoms';
import { RegionHeader } from '@/features/region-world/components/region-header';

import type { IRegionNode } from '@/features/brain-atlas-viewer/types';
import type { IRegionFact } from '@/features/region-world/types';

function region(id: string, children: IRegionNode[] = []): IRegionNode {
  return { id, name: id, acronym: id, color: '#ff0000', annotation: 0, children };
}

function show(facts: IRegionFact[] = []) {
  const store = createStore();
  const onTravel = vi.fn();
  const view = render(
    <Provider store={store}>
      <RegionHeader
        region={region('cortex', [
          region('frontal lobe', [region('frontal pole')]),
          region('insula'),
        ])}
        path={[]}
        facts={facts}
        onTravel={onTravel}
      />
    </Provider>
  );
  const enter = (id: string | null) => act(() => store.set(regionUnderMouseAtom, id));
  return { ...view, onTravel, enter, pointed: () => store.get(pointedRegionAtom) };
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

  it('marks the region that holds the part under the mouse in the 3D brain', () => {
    const { enter } = show();
    enter('frontal pole');
    expect(chip('frontal lobe')).toHaveAttribute('data-marked', 'true');
    expect(chip('insula')).toHaveAttribute('data-marked', 'false');

    enter('insula');
    expect(chip('frontal lobe')).toHaveAttribute('data-marked', 'false');
    expect(chip('insula')).toHaveAttribute('data-marked', 'true');

    enter(null);
    expect(chip('insula')).toHaveAttribute('data-marked', 'false');
  });

  it('marks nothing for a region that is not in the list', () => {
    const { enter } = show();
    enter('cerebellum');
    expect(chip('frontal lobe')).toHaveAttribute('data-marked', 'false');
    expect(chip('insula')).toHaveAttribute('data-marked', 'false');
  });

  it('scrolls the list just enough to show the marked region', () => {
    const { enter } = show();
    const list = screen.getByRole('navigation', { name: 'Regions inside' });
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 300, 80));
    vi.spyOn(chip('insula'), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 176, 90, 32));
    vi.spyOn(chip('frontal lobe'), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 110, 90, 32)
    );

    enter('insula');
    expect(list.scrollTop).toBe(28);

    enter('frontal lobe');
    expect(list.scrollTop).toBe(28);
  });

  it('keeps the place of a fact while it loads and when it has no value', () => {
    show([
      { label: 'of the brain', value: '2%' },
      { label: 'neurons' },
      { label: 'neurons per mm³', value: null },
    ]);

    expect(screen.getAllByRole('term').map(({ textContent }) => textContent)).toEqual([
      'of the brain',
      'neurons',
      'neurons per mm³',
    ]);
    expect(screen.getAllByRole('definition').map(({ textContent }) => textContent)).toEqual([
      '2%',
      '',
      '–',
    ]);
  });
});

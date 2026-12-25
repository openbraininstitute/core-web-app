import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it } from 'vitest';

import { isDataMenuHiddenAtom } from '@/features/brain-atlas-viewer/atoms';
import { DataMenuToggle } from '@/features/brain-atlas-viewer/components/data-menu-toggle';

const show = () => {
  const store = createStore();
  const view = render(
    <Provider store={store}>
      <DataMenuToggle />
    </Provider>
  );
  return { store, ...view };
};

describe('DataMenuToggle', () => {
  it('hides the data menu and brings it back', () => {
    const { store } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Hide the data menu', expanded: true }));
    expect(store.get(isDataMenuHiddenAtom)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Show the data menu', expanded: false }));
    expect(store.get(isDataMenuHiddenAtom)).toBe(false);
  });

  it('brings the menu back when the button itself goes away', () => {
    const { store, unmount } = show();
    fireEvent.click(screen.getByRole('button'));
    unmount();
    expect(store.get(isDataMenuHiddenAtom)).toBe(false);
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { FlagsProvider } from '@/features/feature-flags';
import { defaultFlags } from '@/features/feature-flags/config';
import { EntityGridPicker } from '@/features/logbook/log/entity-grid-picker';
import { useDataNav } from '@/ui/segments/explore/data-nav-context';
import { ExploreDataTypeTabs } from '@/ui/segments/explore/helpers';

import type { ReactNode } from 'react';
import type { BrowseEntityScopeProps } from '@/features/views/listing/types';

vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/ui/layouts/explore-inner-layout', () => ({
  DataInnerLayout: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/ui/segments/explore/default-content', () => ({
  DefaultContent: ({ children }: { children: ReactNode }) => {
    const nav = useDataNav();
    return (
      <>
        <output data-testid="nav">{`${nav?.scope} ${nav?.group} ${nav?.dataType} ${nav?.variantSlug ?? '-'} ${nav?.instanceId}`}</output>
        <button type="button" onClick={() => nav?.onGroupChange(ExploreDataTypeTabs.Simulations)}>
          to simulations
        </button>
        <button type="button" onClick={() => nav?.onListingChange('cell_morphology')}>
          to morphologies
        </button>
        {children}
      </>
    );
  },
}));
vi.mock('@/features/views/listing/browse-entity', () => ({
  BrowseEntityScope: (props: BrowseEntityScopeProps) => (
    <>
      <output data-testid="grid">{`${props.dataType} ${props.scope} ${props.id} ${props.mainTableProps?.selectionType}`}</output>
      <button
        type="button"
        onClick={() =>
          props.mainTableProps?.onRowsSelected?.([
            { id: 'a', name: 'First' },
            { id: 'b', name: 'Second' },
          ] as never)
        }
      >
        tick two rows
      </button>
      <button type="button" onClick={() => props.mainTableProps?.onRowsSelected?.([])}>
        clear rows
      </button>
    </>
  ),
}));

const renderPicker = (multiple = true) => {
  const onClose = vi.fn();
  const onPick = vi.fn();
  render(
    <FlagsProvider flags={defaultFlags}>
      <EntityGridPicker multiple={multiple} onPick={onPick} onClose={onClose} />
    </FlagsProvider>
  );
  return {
    onClose,
    onPick,
    dialog: screen.getByRole('dialog', { name: multiple ? 'Link entities' : 'Replace the entity' }),
  };
};

test('the picker takes focus and Escape closes it', () => {
  const { onClose, dialog } = renderPicker();
  expect(dialog.contains(document.activeElement)).toBe(true);
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('an Escape an inner menu already handled leaves the picker open', () => {
  const { onClose } = renderPicker();
  const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  handled.preventDefault();
  document.dispatchEvent(handled);
  expect(onClose).not.toHaveBeenCalled();
});

test('a click on the backdrop closes the picker', () => {
  const { onClose } = renderPicker();
  const backdrop = document.getElementById('modal-overlay');
  fireEvent.click(backdrop ?? document.body);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('the picker holds the Data nav in state: it opens on public circuits and follows the nav', () => {
  renderPicker();
  expect(screen.getByTestId('nav').textContent).toBe('public models circuit - logbook-picker');
  expect(screen.getByTestId('grid').textContent).toBe('circuit public logbook-picker checkbox');

  fireEvent.click(screen.getByText('to simulations'));
  fireEvent.click(screen.getByText('to morphologies'));
  // Radix tabs switch on the press, not on the click.
  fireEvent.mouseDown(screen.getByRole('tab', { name: 'Project' }), { button: 0 });
  expect(screen.getByTestId('nav').textContent).toBe(
    'project simulations cell_morphology - logbook-picker'
  );
  expect(screen.getByTestId('grid').textContent).toBe(
    'cell_morphology project logbook-picker checkbox'
  );
});

test('the same rows ticked in two listings are linked once', () => {
  const { onPick, onClose } = renderPicker();
  fireEvent.click(screen.getByText('tick two rows'));
  fireEvent.click(screen.getByText('to morphologies'));
  fireEvent.click(screen.getByText('tick two rows'));
  fireEvent.click(screen.getByRole('button', { name: 'Link 2 entities' }));
  expect(onPick).toHaveBeenCalledWith([
    { id: 'a', name: 'First', type: 'circuit' },
    { id: 'b', name: 'Second', type: 'circuit' },
  ]);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('replacing an entity keeps one row only', () => {
  const { onPick } = renderPicker(false);
  expect(screen.getByTestId('grid').textContent).toBe('circuit public logbook-picker radio');
  fireEvent.click(screen.getByText('tick two rows'));
  fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
  expect(onPick).toHaveBeenCalledWith([{ id: 'b', name: 'Second', type: 'circuit' }]);
});

test('an empty selection from a listing that holds no pick keeps the pick', () => {
  const { onPick } = renderPicker(false);
  fireEvent.click(screen.getByText('tick two rows'));
  fireEvent.click(screen.getByText('to morphologies'));
  fireEvent.click(screen.getByText('clear rows'));
  fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
  expect(onPick).toHaveBeenCalledWith([{ id: 'b', name: 'Second', type: 'circuit' }]);
});

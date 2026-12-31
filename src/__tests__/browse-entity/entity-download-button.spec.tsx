import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { downloadArchive } from '@/services/entity-download';
import sessionAtom from '@/state/session';
import { EntityDownloadButton } from '@/ui/segments/data-table/elements/download-button';

import type { Session } from 'next-auth';
import type { EntityCoreIdentifiable } from '@/api/entitycore/types/shared/global';

vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({
    destroy: vi.fn(),
    open: vi.fn(),
    close: vi.fn(),
    error: vi.fn(),
    success: vi.fn(),
  }),
}));

vi.mock('@/services/entity-download', () => ({
  downloadArchive: vi.fn(async () => undefined),
}));

const workspace = { virtualLabId: 'vl-1', projectId: 'proj-1' };

function makeRow(id: string, name?: string): EntityCoreIdentifiable {
  return { id, ...(name ? { name } : {}) } as EntityCoreIdentifiable;
}

function renderDownloadButton({
  selectedRows,
  selectedIds = selectedRows.map((row) => row.id),
  clearSelectedRows = vi.fn(),
  session = { user: { name: 'tester' } } as Session,
  expanding,
  onDownload,
}: {
  selectedRows: EntityCoreIdentifiable[];
  selectedIds?: string[];
  clearSelectedRows?: () => void;
  session?: Session | null;
  expanding?: boolean;
  onDownload?: (rows: EntityCoreIdentifiable[]) => void;
}) {
  const store = createStore();
  store.set(sessionAtom, session);

  return {
    clearSelectedRows,
    store,
    ...render(
      <Provider store={store}>
        <EntityDownloadButton
          selectedIds={selectedIds}
          selectedRows={selectedRows}
          clearSelectedRows={clearSelectedRows}
          dataType={ExtendedEntitiesTypeDict.CellMorphology}
          workspace={workspace}
          expanding={expanding}
          onDownload={onDownload}
        />
      </Provider>
    ),
  };
}

/**
 * Bulk download for every data listing. `browse-entity-grid.tsx` renders this button
 * in `renderBulkActions`; it used to be reached through a `TableControls` pass-through,
 * which is what this spec used to mount.
 */
describe('EntityDownloadButton (data listing bulk download)', () => {
  beforeEach(() => {
    vi.mocked(downloadArchive).mockReset();
    vi.mocked(downloadArchive).mockResolvedValue(undefined);
  });

  it('hides the bulk download button when there is no session', () => {
    renderDownloadButton({
      selectedRows: [makeRow('m1')],
      session: null,
    });

    expect(screen.queryByTestId('bulk-download-button')).not.toBeInTheDocument();
  });

  it('labels a single selection without putting the count in the label', () => {
    renderDownloadButton({ selectedRows: [makeRow('m1')] });

    const button = screen.getByTestId('bulk-download-button');
    expect(button).toHaveTextContent('Download entity');
    expect(button).not.toHaveTextContent('Download entity (1)');
    expect(button).toHaveTextContent('1');
  });

  it('labels a multi selection without putting the count in the label', () => {
    renderDownloadButton({
      selectedRows: [makeRow('m1'), makeRow('m2'), makeRow('m3')],
    });

    const button = screen.getByTestId('bulk-download-button');
    expect(button).toHaveTextContent('Download entities');
    expect(button).not.toHaveTextContent('Download entities (3)');
    expect(button).toHaveTextContent('3');
  });

  it('downloads the selected entity ids through downloadArchive', async () => {
    renderDownloadButton({
      selectedRows: [makeRow('m1'), makeRow('m2')],
    });

    fireEvent.click(screen.getByTestId('bulk-download-button'));

    await waitFor(() => {
      // no single name to name the archive after when several rows are selected
      expect(downloadArchive).toHaveBeenCalledWith(
        EntityTypeDict.CellMorphology,
        ['m1', 'm2'],
        workspace,
        undefined
      );
    });
  });

  it('passes the entity name along when a single row is selected', async () => {
    renderDownloadButton({ selectedRows: [makeRow('m1', 'Morph A')] });

    fireEvent.click(screen.getByTestId('bulk-download-button'));

    await waitFor(() => {
      expect(downloadArchive).toHaveBeenCalledWith(
        EntityTypeDict.CellMorphology,
        ['m1'],
        workspace,
        'Morph A'
      );
    });
  });

  it('downloads every selected id when only one of the rows is loaded', async () => {
    renderDownloadButton({
      selectedIds: ['m1', 'm2', 'm3'],
      selectedRows: [makeRow('m1', 'Morph A')],
    });

    const button = screen.getByTestId('bulk-download-button');
    expect(button).toHaveAccessibleName('Download entities (3 selected)');
    fireEvent.click(button);

    await waitFor(() => {
      expect(downloadArchive).toHaveBeenCalledWith(
        EntityTypeDict.CellMorphology,
        ['m1', 'm2', 'm3'],
        workspace,
        undefined
      );
    });
  });

  it('stays enabled in the toolbar when none of the selected rows is loaded', async () => {
    renderDownloadButton({ selectedIds: ['m1'], selectedRows: [], expanding: true });

    const button = screen.getByTestId('bulk-download-button');
    expect(button).toBeEnabled();
    fireEvent.click(button);

    await waitFor(() => {
      expect(downloadArchive).toHaveBeenCalledWith(
        EntityTypeDict.CellMorphology,
        ['m1'],
        workspace,
        undefined
      );
    });
  });

  it('stays disabled when the page takes over the download and the row is not loaded', () => {
    renderDownloadButton({
      selectedIds: ['m1'],
      selectedRows: [],
      expanding: true,
      onDownload: vi.fn(),
    });

    expect(screen.getByTestId('bulk-download-button')).toBeDisabled();
  });

  it('disables the button while a download is in progress', async () => {
    let resolveDownload!: () => void;
    vi.mocked(downloadArchive).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveDownload = resolve;
        })
    );

    renderDownloadButton({ selectedRows: [makeRow('m1')] });

    fireEvent.click(screen.getByTestId('bulk-download-button'));

    await waitFor(() => {
      expect(screen.getByTestId('bulk-download-button')).toBeDisabled();
    });

    resolveDownload();

    await waitFor(() => {
      expect(screen.getByTestId('bulk-download-button')).not.toBeDisabled();
    });
  });

  it('clears the selection after a successful download', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const clearSelectedRows = vi.fn();

    renderDownloadButton({
      selectedRows: [makeRow('m1')],
      clearSelectedRows,
    });

    fireEvent.click(screen.getByTestId('bulk-download-button'));

    await waitFor(() => {
      expect(downloadArchive).toHaveBeenCalled();
    });

    await vi.advanceTimersByTimeAsync(2000);

    expect(clearSelectedRows).toHaveBeenCalled();
    vi.useRealTimers();
  });
});

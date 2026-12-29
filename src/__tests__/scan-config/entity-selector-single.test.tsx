import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { retrieveEntities } from '@/entity-configuration/domain/requests';
import { scanConfigEntityPreviewAtom } from '@/features/scan-config/bridge/entity-preview';
import { EntitySelectorSingle } from '@/features/scan-config/components/ui-elements/model-selector-single';
import { ScanConfigFromIdType } from '@/features/scan-config/workflow/scan-config-from-id-type';

import type { ComponentProps } from 'react';
import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { TFromIdRef } from '@/features/scan-config/helpers';

const A = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a11';
const B = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a22';
const { EModelFromID } = ScanConfigFromIdType;
const { Emodel, EFeatureExtractionResult } = ExtendedEntitiesTypeDict;

vi.mock('@/entity-configuration/domain/requests', () => ({ retrieveEntities: vi.fn() }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock(
  '@/features/scan-config/components/ui-elements/model-identifier-multiple/browse-widget',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ModelIdentifierBrowseWidget: ({
      onConfirm,
      onCancel,
    }: {
      onConfirm: (refs: TFromIdRef[]) => void;
      onCancel: () => void;
    }) => (
      <>
        <button type="button" onClick={() => onConfirm([{ type: EModelFromID, id_str: B }])}>
          pick B
        </button>
        <button type="button" onClick={onCancel}>
          cancel
        </button>
      </>
    ),
  })
);

const emodel = (id: string) => ({ id, name: `e-model ${id}` }) as EntityCoreIdentifiableNamed;
const onChange = vi.fn();
let store = createStore();

const renderSelector = (props: Partial<ComponentProps<typeof EntitySelectorSingle>> = {}) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Provider store={store}>
        <EntitySelectorSingle entityType={EntityTypeDict.Emodel} onChange={onChange} {...props} />
      </Provider>
    </QueryClientProvider>
  );
const value = { type: EModelFromID, id_str: A };

beforeEach(() => {
  store = createStore();
  onChange.mockReset();
  vi.mocked(retrieveEntities)
    .mockReset()
    .mockImplementation(async ({ ids }) => ids.map(emodel));
});

describe('EntitySelectorSingle', () => {
  it('picks an entity, stores it and previews it', () => {
    renderSelector();
    fireEvent.click(screen.getByRole('button', { name: /select e-model/i }));
    fireEvent.click(screen.getByText('pick B'));

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ type: EModelFromID, id_str: B });
    expect(store.get(scanConfigEntityPreviewAtom)).toMatchObject({ dataType: Emodel, id: B });
    expect(screen.queryByText('pick B')).toBeNull();
  });

  it("stores the field's own reference type, and previews as the type it asks for", () => {
    renderSelector({ valueType: 'MyFromID', resolveAsType: EFeatureExtractionResult });
    fireEvent.click(screen.getByRole('button', { name: /select e-model/i }));
    fireEvent.click(screen.getByText('pick B'));

    expect(onChange).toHaveBeenCalledWith({ type: 'MyFromID', id_str: B });
    expect(store.get(scanConfigEntityPreviewAtom)).toMatchObject({
      dataType: EFeatureExtractionResult,
      id: B,
    });
  });

  it('changes nothing when the list is closed without a pick', async () => {
    renderSelector({ value });
    fireEvent.click(await screen.findByRole('button', { name: `Change e-model ${A}` }));
    fireEvent.click(screen.getByText('cancel'));

    expect(onChange).not.toHaveBeenCalled();
    expect(store.get(scanConfigEntityPreviewAtom)).toMatchObject({ id: A });
  });

  it('removes the entity and closes its preview', async () => {
    store.set(scanConfigEntityPreviewAtom, { dataType: Emodel, id: A });
    renderSelector({ value });
    fireEvent.click(await screen.findByRole('button', { name: `Remove e-model ${A}` }));

    expect(onChange).toHaveBeenCalledWith(null);
    expect(store.get(scanConfigEntityPreviewAtom)).toBeNull();
  });

  it('shows the id of an entity that no longer exists', async () => {
    vi.mocked(retrieveEntities).mockResolvedValue([]);
    renderSelector({ value });

    expect(await screen.findByText(A)).toBeInTheDocument();
  });

  it('loads the entity as the type the field asks for', async () => {
    renderSelector({ value, resolveAsType: EFeatureExtractionResult });

    await waitFor(() =>
      expect(retrieveEntities).toHaveBeenCalledWith(
        expect.objectContaining({ type: EFeatureExtractionResult, ids: [A] })
      )
    );
  });

  it('offers no button when it is read-only', async () => {
    const { unmount } = renderSelector({ disabled: true });
    expect(screen.getByText('No e-model selected')).toBeInTheDocument();
    unmount();

    renderSelector({ disabled: true, value });
    expect(await screen.findByText(`e-model ${A}`)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /change|remove/i })).toBeNull();
  });
});

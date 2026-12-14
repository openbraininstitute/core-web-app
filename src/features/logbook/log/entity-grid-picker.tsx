import { isNil, uniqBy } from 'es-toolkit';
import { useEffect, useEffectEvent, useState } from 'react';
import { match } from 'ts-pattern';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkspaceScope, WorkspaceSection } from '@/constants';
import { useFlags } from '@/features/feature-flags';
import { blockTypeOf } from '@/features/logbook/api/entities';
import { ENTITY_PICKER_GRID_ID } from '@/features/logbook/constants';
import { BrowseEntityScope } from '@/features/views/listing/browse-entity';
import { DATA_BROWSE_ALLOWED_ENTITIES } from '@/features/views/listing/data-browse-entities';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { DataInnerLayout } from '@/ui/layouts/explore-inner-layout';
import { Icon } from '@/ui/molecules/icon';
import { Modal } from '@/ui/molecules/modal';
import { DataNavContext } from '@/ui/segments/explore/data-nav-context';
import { DefaultContent as ExploreDefaultContent } from '@/ui/segments/explore/default-content';
import {
  BrowseExperimentalDataExtendedTypes,
  ExploreDataTypeTabs,
  isShownInData,
  ModelDataExtendedTypes,
  SimulationDataExtendedTypes,
} from '@/ui/segments/explore/helpers';
import {
  makeSelectEntityClickEvent,
  useMiniDetailView,
} from '@/ui/segments/mini-detail-view/event';
import { TabsSelector } from '@/ui/segments/shared/scope-selector';
import { AppUInterfaceSection, resolveDataKey } from '@/utils/key-builder';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { TWorkspaceScope } from '@/constants';
import type { FeatureFlags } from '@/features/feature-flags';
import type {
  IEntityGridPickerProps,
  IPickedEntity,
  IPickerListing,
  TPickedRows,
} from '@/features/logbook/types';
import type { IDataNav } from '@/ui/segments/explore/data-nav-context';
import type { TExploreDataTypeTabs } from '@/ui/segments/explore/helpers';

const GROUPS = [
  [ExploreDataTypeTabs.Experimental, BrowseExperimentalDataExtendedTypes],
  [ExploreDataTypeTabs.Models, ModelDataExtendedTypes],
  [ExploreDataTypeTabs.Simulations, SimulationDataExtendedTypes],
] as const;
const allowed = new Set<string>(DATA_BROWSE_ALLOWED_ENTITIES);

function firstListing(flags: FeatureFlags): {
  readonly group: TExploreDataTypeTabs;
  readonly listing: IPickerListing;
} {
  const listed = GROUPS.flatMap(([group, configs]) =>
    Object.values(configs)
      .filter((config) => allowed.has(config.extendedType) && isShownInData(config, flags))
      .map((config) => ({ group, dataType: config.extendedType as TExtendedEntitiesTypeDict }))
  );
  const first =
    listed.find((item) => item.dataType === ExtendedEntitiesTypeDict.Circuit) ?? listed[0];
  return {
    group: first?.group ?? ExploreDataTypeTabs.Experimental,
    listing: { dataType: first?.dataType ?? ExtendedEntitiesTypeDict.CellMorphology },
  };
}

const keyOf = (listing: IPickerListing): string =>
  `${listing.dataType}/${listing.variantSlug ?? ''}`;

/** Picks entities with the Data page's own nav, grid and mini detail view. Its state lives here and goes down with `DataNavContext`, not in the address. */
export function EntityGridPicker({ multiple, onPick, onClose }: IEntityGridPickerProps) {
  const { projectId } = useWorkspace();
  const flags = useFlags();
  const [start] = useState(() => firstListing(flags));
  const [scope, setScope] = useState<TWorkspaceScope>(WorkspaceScope.Public);
  const [group, setGroup] = useState(start.group);
  const [listing, setListing] = useState(start.listing);
  const [picked, setPicked] = useState<TPickedRows>({});
  const { setMdv } = useMiniDetailView();

  const listingKey = keyOf(listing);
  const all = uniqBy(
    Object.values(picked).flatMap(({ dataType, rows }) =>
      rows.map(
        (row): IPickedEntity => ({ id: row.id, name: row.name, type: blockTypeOf(dataType) })
      )
    ),
    (entity) => entity.id
  );
  const nav: IDataNav = {
    scope,
    group,
    dataType: listing.dataType,
    variantSlug: listing.variantSlug,
    instanceId: ENTITY_PICKER_GRID_ID,
    onGroupChange: setGroup,
    onListingChange: (dataType, variant) => setListing({ dataType, variantSlug: variant?.slug }),
  };

  const changeScope = (next: string): void => {
    makeSelectEntityClickEvent({ display: false, data: null });
    setMdv(false);
    setScope(next as TWorkspaceScope);
  };
  const chooseRows = (selected: EntityCoreIdentifiableNamed[]): void => {
    if (selected.length === 0 && isNil(picked[listingKey])) return;
    const rows = multiple ? selected : selected.slice(-1);
    const entry = { [listingKey]: { dataType: listing.dataType, rows } };
    setPicked((current) => (multiple ? { ...current, ...entry } : entry));
  };
  const confirm = (): void => {
    if (all.length === 0) return;
    onPick(all);
    onClose();
  };

  const closeOnEscape = useEffectEvent((event: KeyboardEvent): void => {
    if (event.key === 'Escape' && !event.defaultPrevented) onClose();
  });
  useEffect(() => {
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, []);
  const title = multiple ? 'Link entities' : 'Replace the entity';

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      closable={false}
      keyboard={false}
      size="auto"
      zIndex={41}
      container={() => document.querySelector<HTMLElement>('.logbook-root') ?? document.body}
      overlayClassName="bg-primary-10/32 backdrop-blur-none"
      headerClassName="sr-only"
      className="logbook-card flex h-[min(860px,calc(100vh-32px))] w-[min(1360px,calc(100vw-32px))] flex-col overflow-hidden rounded-[24px] shadow-card"
      bodyClassName="relative flex max-h-none min-h-0 flex-1 flex-col overflow-hidden p-0"
    >
      <header className="flex flex-none items-center gap-3 px-3 pt-3 pb-2">
        <TabsSelector
          id="logbook-picker-scope"
          activeTab={scope}
          onValueChange={changeScope}
          className="w-auto max-w-max"
        />
        <h2 className="ml-auto min-w-0 truncate text-[17px] font-bold text-primary-9">{title}</h2>
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={14} stroke={2.4} />
        </button>
      </header>

      <div className="min-h-0 flex-1">
        <DataNavContext value={nav}>
          <DataInnerLayout className="m-0 h-full max-h-none w-full rounded-none border-0 bg-white px-3 pt-0">
            <ExploreDefaultContent
              dataKey={resolveDataKey({ projectId, section: AppUInterfaceSection.Data })}
            >
              <BrowseEntityScope
                key={listingKey}
                id={ENTITY_PICKER_GRID_ID}
                section={WorkspaceSection.Data}
                dataType={listing.dataType}
                variantSlug={listing.variantSlug}
                scope={scope}
                allowDownload={false}
                allowDelete={false}
                mainTableProps={{
                  selectionType: multiple ? 'checkbox' : 'radio',
                  selectedRows: picked[listingKey]?.rows ?? [],
                  onRowsSelected: chooseRows,
                  hideSelectAll: !multiple,
                }}
                miniViewProps={{ openDetailsInNewTab: true, hideUseModelAction: true }}
              />
            </ExploreDefaultContent>
          </DataInnerLayout>
        </DataNavContext>
      </div>

      <footer className="flex flex-none items-center justify-end gap-3 border-t border-rule-soft px-5 py-3">
        <button
          type="button"
          className="h-10 rounded-full border-0 px-4 text-[14px] font-semibold text-primary-9 hover:bg-fill-2"
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          type="button"
          className="logbook-btn-navy inline-flex items-center gap-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          aria-disabled={all.length === 0}
          onClick={confirm}
        >
          <Icon name={multiple ? 'link' : 'replace'} size={16} />
          {match({ multiple, count: all.length })
            .with({ multiple: false }, () => 'Replace')
            .with({ count: 0 }, () => 'Link entities')
            .otherwise(({ count }) => `Link ${count} ${count === 1 ? 'entity' : 'entities'}`)}
        </button>
      </footer>
    </Modal>
  );
}

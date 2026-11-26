'use client';

import {
  AddNewEntryProvider,
  CreateEntryProvider,
  TakeAddNewRequestProvider,
} from '@/features/scan-config/components/hooks/create-entry';
import { OpenBlockProvider } from '@/features/scan-config/components/hooks/open-block';
import {
  checksMEModelCompatibility,
  MEMODEL_INPUTS_BLOCK,
  MEModelCompatibilityResult,
} from '@/features/scan-config/components/memodel-compatibility';
import { ScanConfigForm } from '@/features/scan-config/components/scan-config-form';
import {
  hasSectionOverview,
  SectionOverview,
  showsSectionOverview,
} from '@/features/scan-config/components/ui-blocks/section-overview';
import { Left, Middle } from '@/features/scan-config/components/ui-columns';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';
import type { ScanConfigTemplateProps } from './types';
import type { ScanConfigTemplateState } from './use-scan-config-template';

import styles from '@/features/scan-config/scan-config.module.css';

type ColumnProps = {
  props: ScanConfigTemplateProps;
  state: ScanConfigTemplateState;
};

/** The form around the left and middle columns; its submit generates the campaign. A read-only view has nothing to submit. */
export function ConfigForm({
  props,
  state,
  className,
  children,
}: ColumnProps & { className?: string; children: ReactNode }) {
  if (props.readOnly) return <div className={className}>{children}</div>;

  return (
    <ScanConfigForm
      loading={state.loading}
      campaignId={state.campaignId}
      setCampaignId={state.setCampaignId}
      setLoading={state.setLoading}
      setTab={state.setTab}
      activity={props.activity}
      generatedApiUrl={props.generatedEndpoint}
      entityType={props.entityType}
      campaignEntityType={props.campaignEntityType}
      schema={props.schema}
      i18n={props.i18n}
      resultsTab={props.resultsTab}
      className={className}
    >
      {children}
    </ScanConfigForm>
  );
}

/** Left tab/tree column, identical across every layout. */
export function LeftColumn({ props, state, formShown }: ColumnProps & { formShown?: boolean }) {
  return (
    <Left
      schema={props.schema}
      selectedRootElement={state.selectedRootElement}
      setSelectedRootElement={state.setSelectedRootElement}
      setConfig={state.setConfig}
      campaignId={state.campaignId}
      singleScanId={props.singleScanId}
      loading={state.loading}
      selectedEntry={state.selectedEntry}
      setSelectedEntry={state.setSelectedEntry}
      setEditing={state.setEditing}
      readOnly={props.readOnly}
      newKey={state.newKey}
      setNewKey={state.setNewKey}
      isEditingKey={state.isEditingKey}
      setIsEditingKey={state.setIsEditingKey}
      activity={props.activity}
      aiEnabled={props.aiEnabled}
      selectedMechanismsTab={state.selectedMechanismsTab}
      setSelectedMechanismsTab={state.setSelectedMechanismsTab}
      formShown={formShown ?? state.editing}
      i18n={props.i18n}
    />
  );
}

/**
 * Middle configuration form. Just the `<Middle>` itself — the wrapping
 * container (scroll, borders, any sub-column grid) is owned by each layout.
 */
export function MiddleColumnContent({
  props,
  state,
  onClose,
}: ColumnProps & { onClose?: () => void }) {
  const { selectedSchema } = state;
  if (selectedSchema === undefined) return null;
  // A section picked without one of its blocks: describe it, from the schema.
  if (showsSectionOverview(state) && hasSectionOverview(selectedSchema)) {
    return (
      <SectionOverview
        rootElement={state.selectedRootElement}
        schema={selectedSchema}
        campaignId={state.campaignId}
        loading={state.loading}
        readOnly={props.readOnly}
        onAdd={() => state.setEditing(true)}
        onClose={onClose}
      />
    );
  }
  if (!state.editing) return null;

  const showsMEModelCompatibility =
    checksMEModelCompatibility(props) && state.selectedRootElement === MEMODEL_INPUTS_BLOCK;

  return (
    <OpenBlockProvider value={state.openBlock}>
      <CreateEntryProvider value={state.createEntry}>
        <AddNewEntryProvider value={state.addNewEntry}>
          <TakeAddNewRequestProvider value={state.takeAddNewRequest}>
            <Middle
              key={`${props.schemaName}_${state.selectedRootElement}_${state.selectedEntry}_${state.selectedMechanismsTab}`}
              schema={props.schema}
              selectedRootElement={state.selectedRootElement}
              editing={state.editing}
              selectedEntry={state.selectedEntry}
              setSelectedEntry={state.setSelectedEntry}
              campaignId={state.campaignId}
              loading={state.loading}
              entity={props.entity}
              onNewBlockClick={() => {
                state.setNewKey('');
                state.setIsEditingKey(false);
              }}
              selectedSchema={selectedSchema}
              schemaMappingConfig={props.schemaMappingConfig}
              entityType={props.entityType}
              selectedMechanismsTab={state.selectedMechanismsTab}
              selectedRegionChoice={state.selectedRegionChoice}
              setSelectedRegionChoice={state.setSelectedRegionChoice}
              onClose={onClose}
            />
            {showsMEModelCompatibility && <MEModelCompatibilityResult />}
          </TakeAddNewRequestProvider>
        </AddNewEntryProvider>
      </CreateEntryProvider>
    </OpenBlockProvider>
  );
}

const MIDDLE_WRAPPER_BASE = cn(
  'h-full min-w-0 overflow-x-hidden overflow-y-auto no-scrollbar border-r border-l border-gray-200 px-3'
);

/** Standard scrollable middle wrapper used by the default layout. */
export function MiddleColumn({
  props,
  state,
  className,
  onClose,
}: ColumnProps & { className?: string; onClose?: () => void }) {
  return (
    <div
      id="scan-config-controls-middle"
      data-testid="scan-config-middle-content"
      className={cn(styles.scrollable, MIDDLE_WRAPPER_BASE, className)}
    >
      <MiddleColumnContent props={props} state={state} onClose={onClose} />
    </div>
  );
}

export { MIDDLE_WRAPPER_BASE };

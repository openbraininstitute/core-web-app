import { useCallback } from 'react';

import { AddEntryButton, canAddEntry } from '@/features/scan-config/components/add-entry';
import { CloseFormButton } from '@/features/scan-config/components/shared/form-header-buttons';
import { renderMathInText } from '@/features/scan-config/components/shared/render-math-in-text';
import { useRootElementDiff } from '@/features/scan-config/hooks/use-root-element-diff';
import { ScanConfigUIElementDict } from '@/features/scan-config/types';
import { useConfigValue, useEntrySummaries } from '@/features/scan-config/use-config-store';
import { useAIConfig } from '@/services/ai-agent';
import { MarkdownDescription } from '@/ui/molecules/markdown-description';

import type { Config, IBlockDictionary } from '@/features/scan-config/types';

/** True where a section shows an overview in the central panel (and needs no hover tooltip). */
export function hasSectionOverview(schema: {
  ui_element?: unknown;
  description?: string;
}): schema is IBlockDictionary {
  return schema.ui_element === ScanConfigUIElementDict.BlockDictionary && !!schema.description;
}

/**
 * Whether the form column shows a section's overview: a dictionary with a description is picked
 * without one of its blocks and no variant picker is open.
 */
export function showsSectionOverview({
  editing,
  selectedEntry,
  selectedSchema,
}: {
  editing: boolean;
  selectedEntry: string;
  selectedSchema: { ui_element?: unknown; description?: string } | undefined;
}): boolean {
  return !editing && selectedEntry === '' && !!selectedSchema && hasSectionOverview(selectedSchema);
}

type SectionOverviewProps = {
  rootElement: string;
  schema: IBlockDictionary;
  campaignId: string;
  loading: boolean;
  readOnly?: boolean;
  /** Same action as the row's "+": opens the variant picker for this section. */
  onAdd: () => void;
  /** Folds the form column away, as the picker's × does. */
  onClose?: () => void;
};

/**
 * Central-panel overview of a top-level block dictionary that is selected without one of
 * its blocks. The text is the schema's own description of the section.
 */
export function SectionOverview({
  rootElement,
  schema,
  campaignId,
  loading,
  readOnly,
  onAdd,
  onClose,
}: SectionOverviewProps) {
  const { isChatReady } = useAIConfig();
  const { highlights } = useRootElementDiff(rootElement);
  const count = useEntrySummaries(rootElement).length;
  const hasSection = useConfigValue(
    useCallback((config: Config) => Boolean(config[rootElement]), [rootElement])
  );
  const singular = (schema.singular_name ?? 'block').toLowerCase();
  const canAdd =
    hasSection &&
    canAddEntry({
      campaignId,
      loading,
      readOnly: !!readOnly,
      isChatReady,
      highlightCount: highlights.length,
    });

  let guidance: string;
  if (count === 0) {
    guidance = canAdd
      ? `Nothing here yet. Add a ${singular} to begin.`
      : `Nothing here yet. ${schema.title} cannot be edited right now.`;
  } else {
    guidance = `${count} configured. Select one in the list to edit it${canAdd ? ', or add another' : ''}.`;
  }

  return (
    <section
      data-testid={`scan-config-section-overview-${rootElement}`}
      className="flex flex-col gap-4 py-4"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-primary-9 text-xl font-bold">{renderMathInText(schema.title)}</h2>
        {onClose && <CloseFormButton onClose={onClose} />}
      </div>
      <MarkdownDescription className="text-base text-gray-600">
        {schema.description}
      </MarkdownDescription>
      <p
        data-testid={`scan-config-section-overview-guidance-${rootElement}`}
        className="text-sm text-gray-500"
      >
        {guidance}
      </p>
      {canAdd && (
        <div className="max-w-xs">
          <AddEntryButton
            singularName={schema.singular_name}
            onClick={onAdd}
            testId={`scan-config-section-overview-add-${rootElement}`}
          />
        </div>
      )}
    </section>
  );
}

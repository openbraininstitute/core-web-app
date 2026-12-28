'use client';

import { Button, Empty, Modal } from 'antd';
import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';
import { filter, find, isEmpty, isNil, isString, reject } from 'es-toolkit/compat';
import { isValidElement, type JSX, type ReactNode, useEffect, useState } from 'react';

import { AgentType, MeasurementStatistic } from '@/api/entitycore/types/shared/global';
import { tryCatch } from '@/api/utils';
import { type TViewVariant, ViewVariant } from '@/constants';
import { EmptyValue } from '@/entity-configuration/definitions/empty-value';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { PreviewThumbnail } from '@/features/thumbnail/preview';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { cn } from '@/utils/css-class';

import type { EntityCoreDensityObjectTypes, ICellMorphology } from '@/api/entitycore/types';
import type { ICellMorphologyExpanded } from '@/api/entitycore/types/entities/cell-morphology';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type {
  AssetLabel,
  EntityCoreIdentifiable,
  EntityCoreResource,
  IContributor,
  ILicense,
  MeasurementBase,
} from '@/api/entitycore/types/shared/global';

const ContributorsMode = {
  Modal: 'modal',
  Inline: 'inline',
} as const;
type TContributorsMode = (typeof ContributorsMode)[keyof typeof ContributorsMode];

export { EmptyValue };

export const EmptyPreview = (
  <Empty
    key="no-asset-empty-thumbnail"
    description="Error loading thumbnail"
    image={Empty.PRESENTED_IMAGE_SIMPLE}
    className="h-full! w-full!"
  />
);

export const renderLicense = ({ license }: { license?: ILicense | null }) => {
  if (!license) return null;
  return (
    <a
      title={license.label ?? license.description ?? ''}
      id={license.id}
      href={license.name}
      target="_blank"
      rel="noopener noreferrer"
      className="line-clamp-1 truncate text-inherit"
    >
      {license.label ?? 'View license'} 🔗
    </a>
  );
};

export const renderEmptyOrValue = (value: any) => {
  return isNil(value) || isEmpty(value) ? EmptyValue : value;
};

export const renderAsString = (value: any) => {
  return String(value);
};

export const renderArray = (array: Array<string | JSX.Element | null>) => {
  return filter(
    array.map((item) => {
      if (isString(item))
        return (
          <div key={item} className="line-clamp-1 text-ellipsis" title={item}>
            {item}
          </div>
        );
      if (isValidElement(item)) return item;
      return null;
    }),
    (o) => !isNil(o)
  );
};

export const renderDictionaryKeys = (
  dictionary: Record<string, string>,
  Component: React.ComponentType<{ field: string; value: string }>,
  containerClassName?: string
) => {
  return (
    <div className={containerClassName}>
      {Object.entries(dictionary).map(([field, value]) => (
        <Component key={field} field={field} value={value} />
      ))}
    </div>
  );
};

export const renderDate = (isoDateString?: string | null) => {
  if (isNil(isoDateString)) return EmptyValue;
  return format(parseISO(isoDateString), 'dd.MM.yyyy');
};

export const renderEmail = (email?: string | null, variant?: TViewVariant) => {
  if (isNil(email)) return EmptyValue;
  return (
    <a
      href={`mailto:${email}`}
      className={cn('hover:underline', {
        'text-white!': variant === ViewVariant.Default,
        'text-primary-7': variant === ViewVariant.Light,
      })}
    >
      {email}
    </a>
  );
};

export function RenderCustomField<R extends EntityCoreIdentifiable>({
  entityId,
  entityType,
  CustomComponent,
}: {
  entityId: string;
  entityType: TExtendedEntitiesTypeDict;
  CustomComponent: ({
    data,
    loading,
    error,
  }: {
    data?: R | null;
    loading?: boolean;
    error?: string | null;
  }) => JSX.Element;
}) {
  const [payload, setPayload] = useState<{
    entity: null | R;
    error: string | null;
    loading: boolean;
  } | null>(null);
  const { virtualLabId, projectId } = useWorkspace();
  const entityConfig = getEntityByExtendedType({ type: entityType });

  useEffect(() => {
    async function getEntity() {
      setPayload({ entity: null, error: null, loading: true });
      if (entityConfig?.api.query.one && entityId) {
        const { data, error } = await tryCatch<R, any>(
          // @ts-expect-error
          entityConfig.api.query.one({ id: entityId, context: { virtualLabId, projectId } })
        );
        if (data) setPayload({ entity: data, error: null, loading: false });
        if (error) setPayload({ entity: null, error: 'error loading entity', loading: false });
      }
    }
    getEntity();
  }, [entityId, virtualLabId, projectId, entityConfig]);

  return (
    <CustomComponent loading={payload?.loading} error={payload?.error} data={payload?.entity} />
  );
}

export const renderTimestamp = (timestamp: Date) => {
  if (isValid(timestamp)) return formatDistanceToNow(timestamp, { addSuffix: true });
};

export const PreviewTarget = {
  Simulation: 'simulation',
  Stimulus: 'stimulus',
  AssetLabel: 'assetLabel',
} as const;

export type TPreviewTarget = (typeof PreviewTarget)[keyof typeof PreviewTarget];

export type TThumbnailServiceTarget = Exclude<TPreviewTarget, 'assetLabel'>;
export type TEntityAssetTarget = Extract<TPreviewTarget, 'assetLabel'>;

export function renderPreview<T extends EntityCoreResource>(
  resource: T,
  size?: { height?: number | string; width?: number | string },
  className?: string,
  rootClassName?: string,
  loadingClassName?: string,
  fill?: boolean,
  customRender?: (src: string) => ReactNode,
  target?: TThumbnailServiceTarget,
  label?: undefined,
  dpi?: number
): JSX.Element;

export function renderPreview<T extends EntityCoreResource>(
  resource: T,
  size?: { height?: number | string; width?: number | string },
  className?: string,
  rootClassName?: string,
  loadingClassName?: string,
  fill?: boolean,
  customRender?: (src: string) => ReactNode,
  target?: TEntityAssetTarget,
  label?: AssetLabel,
  dpi?: number
): JSX.Element;

export function renderPreview<T extends EntityCoreResource>(
  resource: T,
  size?: { height?: number | string; width?: number | string },
  className?: string,
  rootClassName?: string,
  loadingClassName?: string,
  fill?: boolean,
  customRender?: (src: string) => ReactNode,
  target?: TThumbnailServiceTarget | TEntityAssetTarget,
  label?: AssetLabel,
  dpi?: number
) {
  if (target === PreviewTarget.AssetLabel) {
    return (
      <PreviewThumbnail
        entity={resource}
        width={size?.width}
        height={size?.height}
        className={className}
        rootClassName={rootClassName}
        loadingClassName={loadingClassName}
        fill={fill}
        target={target as TEntityAssetTarget}
        label={label as AssetLabel}
        customRender={customRender}
        dpi={dpi}
      />
    );
  }
  return (
    <PreviewThumbnail
      entity={resource}
      width={size?.width}
      height={size?.height}
      className={className}
      rootClassName={rootClassName}
      loadingClassName={loadingClassName}
      fill={fill}
      target={target as TThumbnailServiceTarget}
      customRender={customRender}
      dpi={dpi}
    />
  );
}

export default function getMeasurements(r: EntityCoreDensityObjectTypes) {
  const mean = find(r.measurements, { name: MeasurementStatistic.mean });
  const std = find(r.measurements, { name: MeasurementStatistic.standard_deviation });
  const ss = find(r.measurements, { name: MeasurementStatistic.sample_size });
  const se = find(r.measurements, { name: MeasurementStatistic.standard_error });
  return { mean, std, ss, se };
}

export function renderFloatNumber(num?: number, fixed: number = 4) {
  if (!num) return '';
  return Number(num.toPrecision(fixed)).toLocaleString('en-US');
}

export function renderMeanStd({
  std,
  mean,
}: {
  mean: MeasurementBase | undefined;
  std: MeasurementBase | undefined;
}) {
  const field = std
    ? `${renderFloatNumber(mean?.value)} ± ${renderFloatNumber(std?.value)}`
    : `${renderFloatNumber(mean?.value)}`;
  return <>{field}</>;
}

export function renderLocalizedNumber(
  value: number | null,
  options?: Intl.NumberFormatOptions
): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return EmptyValue;

  return new Intl.NumberFormat('de-CH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
    ...options,
  }).format(value);
}

/**
 * Renders a specific morphology measurement
 *
 * @param {ICellMorphologyExpanded} morphology
 * @param {string} structuralDomain - The compartment to serialize.
 * @param {string} label - The label to serialize.
 * @param {string} measurementType - The statistic to serialize.
 * @param {boolean} showUnits - Whether to show the units.
 *
 * @returns {string} - The rendered text value.
 */
export const renderMorphologyMeasurement = (
  morphology: ICellMorphologyExpanded | ICellMorphology,
  structuralDomain: string,
  label: string,
  measurementType: string,
  showUnits?: boolean
): ReactNode => {
  if (!morphology || !('measurement_annotation' in morphology)) return EmptyValue;

  const measurementKinds = morphology.measurement_annotation?.measurement_kinds;

  const measurementKind = measurementKinds?.find(
    (mk) => mk.structural_domain === structuralDomain && mk.pref_label === label
  );

  const measurement = measurementKind?.measurement_items.find((mi) => mi.name === measurementType);

  if (!measurement) return EmptyValue;

  const { unit } = measurement;
  let { value } = measurement;

  const unitSuffix = showUnits ? ` ${unit}` : '';

  // TODO: This is a workaround to show soma diameter when a radius is provided.
  if (label === 'soma_radius') value = 2 * measurement.value;

  return `${renderFloatNumber(value)}${unitSuffix}`;
};

function ContributorsModalTrigger({
  contributors,
}: {
  contributors: IContributor[];
}): React.ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button type="link" onClick={() => setIsOpen(true)} className="mt-2 h-auto p-0 text-gray-600">
        View {contributors.length} Contributor{contributors.length > 1 ? 's' : ''}
      </Button>
      {renderContributorsModal(
        contributors,
        isOpen,
        () => setIsOpen(false),
        ContributorsMode.Modal
      )}
    </>
  );
}

export const renderContributorsModal = (
  contributors: IContributor[],
  open: boolean,
  onClose: () => void,
  mode: TContributorsMode = ContributorsMode.Modal
): ReactNode => {
  const getName = (c: IContributor) =>
    `${'given_name' in c.agent ? c.agent.given_name : ''} ${'family_name' in c.agent ? c.agent.family_name : ''}`.trim() ||
    c.agent.pref_label;

  const consortia = filter(contributors, { agent: { type: AgentType.Consortium } });
  const other = reject(contributors, { agent: { type: AgentType.Consortium } });

  const sortedContributors = [...consortia, ...other];

  if (mode === ContributorsMode.Inline) {
    const displayContributors = sortedContributors.slice(0, 6);
    const hasMoreContributors = sortedContributors.length > 6;

    return (
      <div>
        <span className="line-clamp-2">
          {displayContributors.map((contributor, index) => (
            <span key={`${contributor.agent.pref_label}-${contributor.agent.type}`}>
              {getName(contributor).trim()}
              {index < displayContributors.length - 1 ? '; ' : ''}
            </span>
          ))}
        </span>
        {hasMoreContributors && (
          <>
            {displayContributors.length > 0 && ' '}
            <ContributorsModalTrigger contributors={contributors} />
          </>
        )}
      </div>
    );
  }

  return (
    <Modal
      title="Contributors"
      open={open}
      onCancel={onClose}
      footer={null}
      centered
      width={600}
      style={{
        color: 'var(--primary-8)',
        padding: '32px',
      }}
    >
      <p className="text-primary-8" style={{ margin: 0, fontSize: '18px' }}>
        {sortedContributors.map((contributor, index) => (
          <span key={`${contributor.agent.pref_label}-${contributor.agent.type}`}>
            {getName(contributor).trim()}
            {index < sortedContributors.length - 1 ? '; ' : ''}
          </span>
        ))}
      </p>
    </Modal>
  );
};

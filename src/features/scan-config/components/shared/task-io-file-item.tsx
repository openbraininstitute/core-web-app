import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { isDirectoryAsset } from '@/features/scan-config/components/file-viewer/directory-entries';
import { isAssetBackedFile } from '@/features/scan-config/types';
import { classNames } from '@/util/utils';

import type { ReactNode } from 'react';
import type { TActivityCustomFile } from '@/features/scan-config/types';

/**
 * The single config obi-one writes for every simulation or task of a campaign,
 * whatever the workflow and its asset's label: named alike in every one.
 */
const OBI_ONE_CONFIG_FILE = 'obi_one_coordinate.json';

function splitName(name: string | undefined): { head: string; tail: string } {
  const MAX_TAIL = 12;
  if (!name || name.length <= MAX_TAIL * 2) return { head: name ?? '', tail: '' };

  const boundary = Math.max(name.lastIndexOf('_'), name.lastIndexOf('-'), name.lastIndexOf('.'));
  const cut = boundary > name.length - MAX_TAIL ? boundary : name.length - MAX_TAIL;

  return { head: name.slice(0, cut), tail: name.slice(cut) };
}

/**
 * A row's name. Alone, its tail is pinned so a run id survives the ellipsis. With a detail, the
 * name takes the whole first line and the detail, muted, shares the second with the tag.
 */
function RowName({
  name,
  detail,
  selected,
}: {
  name?: string;
  detail?: string;
  selected?: boolean;
}) {
  const { head, tail } = splitName(name);
  return (
    <>
      <div
        className={classNames(
          'flex min-w-20 items-baseline overflow-hidden font-semibold whitespace-nowrap text-left',
          detail ? 'basis-full' : 'flex-1 basis-0',
          selected ? 'text-white' : 'text-primary-9'
        )}
      >
        {detail ? (
          <span className="min-w-0 truncate">{name}</span>
        ) : (
          <>
            <span className="min-w-0 truncate">{head}</span>
            {tail && <span className="shrink-0">{tail}</span>}
          </>
        )}
      </div>
      {detail && (
        <span
          className={classNames(
            'min-w-0 flex-1 basis-0 truncate text-left text-sm',
            selected ? 'text-white/70' : 'text-neutral-5'
          )}
        >
          {detail}
        </span>
      )}
    </>
  );
}

type Props = {
  id?: string;
  name?: string;
  file: TActivityCustomFile;
  selected?: boolean;
  label?: ReactNode;
  /** a second name after the first, muted; it gives way first, so the first stays readable */
  detail?: string;
  onSelect: (file: TActivityCustomFile) => void;
};

export function TaskIOFileItem({ id, name, file, selected, label, detail, onSelect }: Props) {
  const asset = isAssetBackedFile(file) ? file.asset : undefined;
  const assetPath = isAssetBackedFile(file) ? file.assetPath : undefined;
  const fileName = assetPath?.split('/').at(-1) ?? asset?.path.split('/').at(-1);
  const isDirectory = !!asset && isDirectoryAsset(asset);
  const isCircuitDirectory = isDirectory && asset?.label === AssetLabel.sonata_circuit;
  const displayName =
    name ??
    (isCircuitDirectory
      ? 'Circuit directory'
      : fileName === OBI_ONE_CONFIG_FILE
        ? 'OBI-ONE Config'
        : fileName);
  // a directory asset has no extension to fall back on, and "figures" is not a format
  const badgeContent = label ?? (isDirectory ? 'folder' : fileName?.split('.').at(-1));
  const fullName = detail ? `${displayName} (${detail})` : displayName;

  return (
    <button
      id={id}
      data-testid={`task-io-file-item-${id}`}
      data-file-name={fullName}
      type="button"
      title={fullName}
      className={classNames(
        'group flex w-full cursor-pointer items-center justify-between gap-x-4 rounded-4xl border p-4 transition-colors',
        // with a detail, the name takes the whole first line; the detail and the tag share the second
        detail ? 'flex-wrap gap-y-2' : 'flex-nowrap',
        'shadow-[0_1px_2px_rgba(16,24,40,0.06)]',
        selected
          ? 'border-transparent bg-[linear-gradient(95.07deg,#003A8C_42.23%,#001026_109.71%)]'
          : 'border-[oklch(0.968_0.007_247.896)] bg-white hover:bg-[oklch(0.968_0.007_247.896)]'
      )}
      onClick={() => onSelect(file)}
    >
      <RowName name={displayName} detail={detail} selected={selected} />
      <span
        className={classNames(
          // Its margins pulled in, a tag of two lines reaches into the row's padding
          // rather than making the row taller; the name sets the row's height. It
          // keeps its width up to its cap, so a short name gives way, not the tag.
          'min-w-0 max-w-[48%] shrink-0 truncate rounded-full border px-4 uppercase text-xs py-1 -my-2',
          'transition-[max-width] duration-200 ease-[cubic-bezier(0.2,0,0,1)] hover:max-w-[88%]',
          selected
            ? 'border-white text-primary-9 bg-white'
            : 'border-[oklch(0.968_0.007_247.896)] bg-[oklch(0.929_0.013_255.508)] text-neutral-5'
        )}
      >
        {badgeContent}
      </span>
    </button>
  );
}

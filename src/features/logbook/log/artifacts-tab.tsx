import { isNil } from 'es-toolkit';
import { useDeferredValue, useId, useMemo, useState } from 'react';
import { match } from 'ts-pattern';

import {
  artifactTreeOf,
  folderTrailOf,
  searchArtifacts,
  useArtifacts,
} from '@/features/logbook/api/log-files';
import { SearchField } from '@/features/logbook/board/rail';
import { FOLDER_PEEK } from '@/features/logbook/constants';
import { RowsSkeleton } from '@/features/logbook/elements/skeletons';
import { savedOf } from '@/features/logbook/helpers';
import { ArtifactIcon } from '@/features/logbook/log/artifact-icon';
import { useLogContext } from '@/features/logbook/log/context';
import { keepOpenFolder, openFolderOf } from '@/features/logbook/log/ui-state';
import { Icon } from '@/ui/molecules/icon';
import timeElapsedFromToday from '@/util/date';
import { cn } from '@/utils/css-class';
import { formatBytes } from '@/utils/format';

import type { IArtifact, IArtifactFolder } from '@/features/logbook/types';

const NOTE = 'px-1 text-[13px] leading-normal text-neutral-4';
const NO_ARTIFACTS: readonly IArtifact[] = [];

const itemsOf = (count: number, noun = 'item'): string =>
  `${count} ${count === 1 ? noun : `${noun}s`}`;

const placeOf = (artifact: IArtifact): string | null =>
  match(artifact)
    .with({ path: null }, () => 'Synced pages')
    .with({ where: '' }, () => null)
    .otherwise(({ where }) => where.replaceAll('/', ' / '));

function ArtifactCard({
  artifact,
  active,
  place,
  onOpen,
}: {
  readonly artifact: IArtifact;
  readonly active: boolean;
  readonly place: string | null;
  readonly onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="group flex w-full items-center gap-3 rounded-[14px] border border-transparent bg-fill-card p-2.5 pr-3 text-left transition-[background-color,box-shadow,border-color] duration-150 ease-[ease] hover:bg-fill-card-hover aria-[current=true]:border-primary-4 aria-[current=true]:shadow-card"
        aria-current={active}
        title={`Open ${artifact.name}`}
        onClick={onOpen}
      >
        <ArtifactIcon artifact={artifact} size={40} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[14px] font-semibold text-primary-9">{artifact.name}</span>
          {isNil(place) ? null : (
            <span
              className="inline-flex min-w-0 items-center gap-1 text-[12px] font-semibold text-primary-6"
              title={`In the folder ${place}`}
            >
              <span className="flex flex-none">
                <Icon name="folder" size={12} />
              </span>
              <span className="truncate">{place}</span>
            </span>
          )}
          <span className="flex min-w-0 items-center gap-2 text-[12px] text-neutral-4">
            <span className="flex-none tabular-nums">{formatBytes(artifact.size, 1)}</span>
            {isNil(artifact.savedAt) ? null : (
              <span
                className="inline-flex min-w-0 items-center gap-1 truncate"
                title={`Saved ${savedOf(artifact.savedAt)}`}
              >
                <Icon name="clock" size={11} />
                {timeElapsedFromToday(artifact.savedAt)}
              </span>
            )}
          </span>
        </span>
        <span
          className="grid size-8 flex-none place-items-center rounded-full bg-white text-primary-9 transition-[background-color,color] duration-150 ease-[ease] group-hover:bg-primary-9 group-hover:text-white group-aria-[current=true]:bg-primary-9 group-aria-[current=true]:text-white"
          aria-hidden="true"
        >
          <Icon name="arrowUpRight" size={14} stroke={2.2} />
        </span>
      </button>
    </li>
  );
}

const FOLDER_BACK =
  'M0 30Q0 10 20 10H66C84 10 84 30 102 30H180Q200 30 200 50V220Q200 240 180 240H20Q0 240 0 220Z';
const FOLDER_POCKET =
  'M0 20Q0 0 20 0H70C92 0 92 22 114 22H180Q200 22 200 42V105Q200 125 180 125H20Q0 125 0 105Z';
const SHEET = 'absolute h-[64%] rounded-[9px] bg-white shadow-[0_1px_4px_rgba(0,39,102,0.14)]';

/** A folder card. Plain shapes and a gradient only: a blur, mask or filter puts the card on its own layer, and the text beside it shimmers on hover. */
function FolderCard({
  folder,
  onOpen,
}: {
  readonly folder: IArtifactFolder;
  readonly onOpen: () => void;
}) {
  const frost = useId();
  const peek =
    folder.files.length >= FOLDER_PEEK
      ? folder.files.slice(0, FOLDER_PEEK)
      : [...folder.files, ...folder.folders.flatMap((inner) => inner.files)].slice(0, FOLDER_PEEK);
  return (
    <li>
      <button
        type="button"
        className="group relative block aspect-[5/6] w-full text-left"
        title={`Open the folder ${folder.name}`}
        onClick={onOpen}
      >
        <span
          className="absolute inset-x-0 top-[12.5%] bottom-0 rounded-[10%/9.5%] shadow-[0_6px_14px_rgba(0,39,102,0.10)]"
          aria-hidden="true"
        />
        <svg
          viewBox="0 0 200 240"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full fill-neutral-2/85 transition-[fill] duration-200 group-hover:fill-neutral-2"
          aria-hidden="true"
        >
          <path d={FOLDER_BACK} />
        </svg>
        {folder.count > 2 ? (
          <span className={cn(SHEET, 'top-[13%] right-[7%] left-[15%] rotate-[5deg] opacity-80')} />
        ) : null}
        {folder.count > 1 ? (
          <span className={cn(SHEET, 'top-[11%] right-[12%] left-[10%] -rotate-3 opacity-90')} />
        ) : null}
        <span
          className={cn(
            SHEET,
            'inset-x-[9%] top-[15%] flex flex-col gap-1.5 overflow-hidden p-2.5'
          )}
          aria-hidden="true"
        >
          {peek.map((artifact) => (
            <span key={artifact.id} className="flex min-w-0 items-center gap-1.5">
              <ArtifactIcon artifact={artifact} size={18} />
              <span className="truncate text-[10px] font-semibold text-primary-9">
                {artifact.name}
              </span>
            </span>
          ))}
        </span>
        <svg
          viewBox="0 0 200 125"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-[52%] w-full stroke-white"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={frost} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="[stop-color:var(--color-white)]" stopOpacity="0.8" />
              <stop offset="0.4" className="[stop-color:var(--color-white)]" stopOpacity="0.95" />
              <stop offset="1" className="[stop-color:var(--color-soft)]" />
            </linearGradient>
          </defs>
          <path
            d={FOLDER_POCKET}
            fill={`url(#${frost})`}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 px-3.5 pb-3">
          <span className="truncate text-[15px] font-bold text-primary-9">{folder.name}</span>
          <span className="text-[12px] text-neutral-4">{itemsOf(folder.count)}</span>
        </span>
      </button>
    </li>
  );
}

function FolderTrail({
  trail,
  onOpen,
}: {
  readonly trail: readonly IArtifactFolder[];
  readonly onOpen: (key: string) => void;
}) {
  const parent = trail.at(-2);
  if (isNil(parent)) return null;
  return (
    <nav className="flex min-w-0 items-center gap-1 pb-3" aria-label="Folders">
      <button
        type="button"
        className="logbook-icon-btn size-7 flex-none"
        aria-label="Up one folder"
        title="Up one folder"
        onClick={() => onOpen(parent.key)}
      >
        <Icon name="arrowLeft" size={13} stroke={2.2} />
      </button>
      <ol className="m-0 flex min-w-0 list-none items-center gap-1 p-0 text-[13px] text-neutral-4">
        {trail.map((folder, index) => {
          const last = index === trail.length - 1;
          const name = folder.key === '' ? 'Artifacts' : folder.name;
          return (
            <li key={folder.key} className={cn('flex items-center gap-1', last && 'min-w-0')}>
              {index > 0 ? <Icon name="chevronRight" size={11} stroke={2.4} /> : null}
              {last ? (
                <span className="truncate font-bold text-primary-9" aria-current="page">
                  {name}
                </span>
              ) : (
                <button
                  type="button"
                  className="rounded-md border-0 bg-transparent px-1 font-semibold whitespace-nowrap text-neutral-4 hover:bg-fill-2 hover:text-primary-9"
                  onClick={() => onOpen(folder.key)}
                >
                  {name}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function ArtifactsTab({
  active,
  onOpen,
}: {
  readonly active: string | null;
  readonly onOpen: (id: string) => void;
}) {
  const { project, logId } = useLogContext();
  const artifacts = useArtifacts(logId, project);
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search);
  const searching = query.trim().length > 0;
  const all = artifacts.data ?? NO_ARTIFACTS;
  const found = useMemo(() => searchArtifacts(all, query), [all, query]);
  const tree = useMemo(() => artifactTreeOf(all), [all]);
  const [openKey, setOpenKey] = useState(() => openFolderOf(logId));
  const trail = useMemo(() => folderTrailOf(tree, openKey), [tree, openKey]);
  const folder = trail.at(-1) ?? tree;
  const open = (key: string): void => {
    setOpenKey(key);
    keepOpenFolder(logId, key);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pt-4 pb-3">
        <SearchField
          value={search}
          onSearch={setSearch}
          label="Search artifacts"
          placeholder={
            all.length === 0
              ? 'Search artifacts...'
              : `Search ${itemsOf(all.length, 'artifact')}...`
          }
          className="h-9 bg-soft pl-3"
        />
      </div>
      <div className="scroll-thin @container/files min-h-0 flex-1 overflow-y-auto px-5 pb-10">
        {match(artifacts)
          .with({ status: 'pending' }, () => <RowsSkeleton count={5} />)
          .with({ status: 'error' }, ({ error }) => (
            <p className={NOTE}>The artifacts could not be listed: {error.message}</p>
          ))
          .when(
            () => all.length === 0,
            () => (
              <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
                <span className="grid size-12 place-items-center rounded-2xl bg-soft text-neutral-4">
                  <Icon name="upload" size={22} />
                </span>
                <strong className="text-[15px]">No artifacts yet</strong>
                <p className={cn(NOTE, 'max-w-[280px]')}>
                  Files uploaded with Insert, or saved by an agent, show up here.
                </p>
              </div>
            )
          )
          .when(
            () => searching && found.length === 0,
            () => <p className={NOTE}>No artifact matches “{query.trim()}”.</p>
          )
          .when(
            () => searching,
            () => (
              <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Search results">
                {found.map((artifact) => (
                  <ArtifactCard
                    key={artifact.id}
                    artifact={artifact}
                    active={artifact.id === active}
                    place={placeOf(artifact)}
                    onOpen={() => onOpen(artifact.id)}
                  />
                ))}
              </ul>
            )
          )
          .otherwise(() => (
            <>
              <FolderTrail trail={trail} onOpen={open} />
              {folder.folders.length > 0 ? (
                <ul
                  className="m-0 mb-3 grid list-none grid-cols-1 gap-3 p-0 @[260px]/files:grid-cols-2"
                  aria-label="Folders"
                >
                  {folder.folders.map((inner) => (
                    <FolderCard key={inner.key} folder={inner} onOpen={() => open(inner.key)} />
                  ))}
                </ul>
              ) : null}
              <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Files">
                {folder.files.map((artifact) => (
                  <ArtifactCard
                    key={artifact.id}
                    artifact={artifact}
                    active={artifact.id === active}
                    place={null}
                    onOpen={() => onOpen(artifact.id)}
                  />
                ))}
              </ul>
            </>
          ))}
      </div>
    </div>
  );
}

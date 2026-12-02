import { queryOptions, useQuery } from '@tanstack/react-query';
import { isNil, isNotNil } from 'es-toolkit';
import { match, P } from 'ts-pattern';

import { downloadAsset, listDirectoryOfAssets } from '@/api/entitycore/queries/assets';
import { getResearchLog } from '@/api/entitycore/queries/general/research-log';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { AssetLabel, AssetStatus } from '@/api/entitycore/types/shared/global';
import { createResearchUpload, putResearchUpload } from '@/api/logbook/queries/research';
import { UPLOAD_MAX_BYTES } from '@/features/logbook/constants';
import { IMAGE, savedNameOf } from '@/features/logbook/shared/files';
import { ArtifactKind } from '@/features/logbook/types';
import { keyBuilderLogbook } from '@/ui/use-query-keys/logbook';
import { sha256HexOfBlob } from '@/utils/hash';

import type { IResearchLogAsset } from '@/api/entitycore/types/entities/research-log';
import type { DirectoryListContent } from '@/api/entitycore/types/shared/global';
import type {
  IArtifact,
  IArtifactFolder,
  IArtifactFolderDraft,
  ILogDocument,
  ILogFile,
  ILogFiles,
  IPlannedFile,
  TArtifactKind,
} from '@/features/logbook/types';
import type { WorkspaceContext } from '@/types/common';

const PAGE_TITLE = 'logbook_page_title';
const PAGE_ID = 'logbook_page_id';

const MARKDOWN = /\.(md|markdown)$/i;

const TEXT =
  /\.(py|sh|bash|json|ipynb|ya?ml|toml|js|mjs|ts|r|jl|m|txt|log|mod|hoc|swc|asc|cfg|ini|xml)$/i;

export const kindOf = (name: string): TArtifactKind =>
  match(name)
    .with(P.string.regex(IMAGE), () => ArtifactKind.Image)
    .with(P.string.regex(MARKDOWN), () => ArtifactKind.Markdown)
    .with(P.string.regex(/\.csv$/i), () => ArtifactKind.Table)
    .with(P.string.regex(/\.pdf$/i), () => ArtifactKind.Pdf)
    .with(P.string.regex(TEXT), () => ArtifactKind.Code)
    .otherwise(() => ArtifactKind.Other);

const folderOf = (localPath: string): string => localPath.split('/').slice(0, -1).join('/');

export function artifactsOf(data: ILogFiles): IArtifact[] {
  const documents = data.documents.map((document) => ({
    id: `document:${document.assetId}`,
    name: document.title,
    where: 'synced',
    size: document.size,
    savedAt: null,
    kind: ArtifactKind.Markdown,
    path: null,
    assetId: document.assetId,
    pageId: document.pageId,
  }));
  const files = data.files
    .toSorted((a, b) => b.lastModified.localeCompare(a.lastModified))
    .map((file) => ({
      id: file.path,
      name: file.name,
      where: folderOf(file.localPath),
      size: file.size,
      savedAt: file.lastModified,
      kind: kindOf(file.name),
      path: file.path,
      assetId: null,
      pageId: null,
    }));
  return [...documents, ...files];
}

/**
 * The folder of the synced pages. They are records of their own, not files of the directory;
 * a control character keeps this key apart from any real folder (the server refuses one in a name).
 */
export const SYNCED_FOLDER = '\u0000synced';

const draftOf = (key: string, name: string): IArtifactFolderDraft => ({
  key,
  name,
  folders: new Map(),
  files: [],
});

function folderOfDraft(draft: IArtifactFolderDraft): IArtifactFolder {
  const folders = [...draft.folders.values()]
    .map(folderOfDraft)
    .toSorted(
      (a, b) =>
        Number(b.key === SYNCED_FOLDER) - Number(a.key === SYNCED_FOLDER) ||
        a.name.localeCompare(b.name)
    );
  return {
    key: draft.key,
    name: draft.name,
    folders,
    files: draft.files,
    count: draft.files.length + folders.reduce((sum, folder) => sum + folder.count, 0),
  };
}

/** The artifacts as a folder tree: synced pages in a folder of their own, files in the order given. */
export function artifactTreeOf(artifacts: readonly IArtifact[]): IArtifactFolder {
  const top = draftOf('', '');
  for (const artifact of artifacts) {
    const parts = isNil(artifact.path)
      ? [SYNCED_FOLDER]
      : artifact.where.split('/').filter((part) => part.length > 0);
    let at = top;
    for (const part of parts) {
      const key = at.key === '' ? part : `${at.key}/${part}`;
      const next =
        at.folders.get(part) ?? draftOf(key, part === SYNCED_FOLDER ? 'Synced pages' : part);
      at.folders.set(part, next);
      at = next;
    }
    at.files.push(artifact);
  }
  return folderOfDraft(top);
}

/** The folders from the top down to the one at `key`. A folder that is gone ends the trail at its deepest parent still there. */
export function folderTrailOf(top: IArtifactFolder, key: string): readonly IArtifactFolder[] {
  const trail = [top];
  let at = top;
  for (;;) {
    const inner = at.folders.find((f) => key === f.key || key.startsWith(`${f.key}/`));
    if (isNil(inner)) return trail;
    trail.push(inner);
    at = inner;
  }
}

export function searchArtifacts(artifacts: readonly IArtifact[], query: string): IArtifact[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [...artifacts];
  return artifacts.filter((a) => a.name.toLowerCase().includes(needle));
}

export const UPLOAD_ACCEPT =
  '.png,.jpg,.jpeg,.webp,.gif,.svg,.json,.swc,.nrrd,.obj,.hoc,.asc,.abf,.nwb,.h5,.txt,.mod,.pdf,.glb,.gz,.gzip,.tgz,.ipynb,.zip,.md,.markdown,.csv,.py,.sh';

const HASHED = /^(.+)\.[0-9a-f]{12}(\.[^./]+)?$/;

export function shortPathOf(path: string): string {
  const slash = path.lastIndexOf('/');
  const match = HASHED.exec(path.slice(slash + 1));
  return isNil(match) ? path : `${path.slice(0, slash + 1)}${match[1] ?? ''}${match[2] ?? ''}`;
}

export const toLogFiles = (listing: DirectoryListContent): ILogFile[] =>
  Object.entries(listing.files).map(([path, file]) => {
    const localPath = shortPathOf(path);
    return {
      path,
      localPath,
      name: localPath.split('/').pop() ?? localPath,
      size: file.size,
      lastModified: file.last_modified,
    };
  });

export function findLogFile(files: readonly ILogFile[], src: string): ILogFile | null {
  const exact = files.find((file) => file.path === src);
  if (isNotNil(exact)) return exact;
  const local = shortPathOf(src);
  return (
    files
      .filter((file) => file.localPath === local)
      .toSorted((a, b) => b.lastModified.localeCompare(a.lastModified))[0] ?? null
  );
}

export const documentsOf = (
  assets: readonly Pick<
    IResearchLogAsset,
    'id' | 'path' | 'label' | 'size' | 'is_directory' | 'meta'
  >[]
): ILogDocument[] =>
  assets
    .filter((a) => a.label === AssetLabel.research_log_document && !a.is_directory)
    .map((a) => {
      const title = a.meta?.[PAGE_TITLE];
      const pageId = a.meta?.[PAGE_ID];
      return {
        assetId: a.id,
        path: a.path,
        title: typeof title === 'string' && title.trim() !== '' ? title : a.path,
        pageId: typeof pageId === 'string' ? pageId : null,
        size: a.size,
      };
    });

async function readLogFiles(
  logId: string,
  project: WorkspaceContext,
  signal?: AbortSignal
): Promise<ILogFiles> {
  const log = await getResearchLog({ id: logId, context: project, signal });
  const documents = documentsOf(log.assets);
  const folder = log.assets.find(
    (a) =>
      a.label === AssetLabel.research_log_files &&
      a.is_directory &&
      a.status === AssetStatus.CREATED
  );
  if (isNil(folder)) return { folderId: null, files: [], documents };
  const listing = await listDirectoryOfAssets({
    ctx: project,
    entityType: EntityTypeDict.ResearchLog,
    entityId: logId,
    id: folder.id,
    signal,
  });
  return { folderId: folder.id, files: toLogFiles(listing), documents };
}

export const logFilesQuery = (logId: string, project: WorkspaceContext) =>
  queryOptions({
    queryKey: keyBuilderLogbook.files(logId),
    queryFn: ({ signal }) => readLogFiles(logId, project, signal),
    staleTime: 30_000,
  });

export const useArtifacts = (logId: string, project: WorkspaceContext) =>
  useQuery({ ...logFilesQuery(logId, project), select: artifactsOf });

const downloadLogAsset = (
  logId: string,
  assetId: string,
  project: WorkspaceContext,
  signal: AbortSignal,
  path = ''
): Promise<Response> =>
  downloadAsset({
    ctx: project,
    entityType: EntityTypeDict.ResearchLog,
    entityId: logId,
    id: assetId,
    assetPath: path,
    asRawResponse: true,
    signal,
  });

export const fileTextQuery = (
  logId: string,
  folderId: string,
  path: string,
  project: WorkspaceContext
) =>
  queryOptions({
    queryKey: keyBuilderLogbook.fileText(logId, path),
    queryFn: async ({ signal }) =>
      (await downloadLogAsset(logId, folderId, project, signal, path)).text(),
    staleTime: Number.POSITIVE_INFINITY,
  });

export const documentTextQuery = (logId: string, assetId: string, project: WorkspaceContext) =>
  queryOptions({
    queryKey: keyBuilderLogbook.documentText(logId, assetId),
    queryFn: async ({ signal }) => (await downloadLogAsset(logId, assetId, project, signal)).text(),
  });

export const fileBlobQuery = (
  logId: string,
  folderId: string,
  path: string,
  project: WorkspaceContext
) =>
  queryOptions({
    queryKey: keyBuilderLogbook.fileBlob(logId, path),
    queryFn: async ({ signal }) =>
      (await downloadLogAsset(logId, folderId, project, signal, path)).blob(),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 5 * 60_000,
  });

export const isTooLarge = (size: number, max = UPLOAD_MAX_BYTES): boolean => size > max;

export async function planFile(file: File): Promise<IPlannedFile> {
  const sha256 = await sha256HexOfBlob(file);
  return { path: savedNameOf(file.name, sha256), size: file.size, sha256 };
}

export async function uploadLogFile({
  logId,
  project,
  file,
  planned,
  onProgress,
}: {
  logId: string;
  project: WorkspaceContext;
  file: File;
  planned: IPlannedFile;
  onProgress?: (sent: number) => void;
}): Promise<void> {
  const answer = await createResearchUpload({
    id: logId,
    context: project,
    file: { name: file.name, size: planned.size, sha256: planned.sha256 },
  });
  if (answer.path !== planned.path)
    throw new Error(`The server saved ${file.name} as ${answer.path}, not ${planned.path}`);
  if (isNil(answer.upload)) return;
  await putResearchUpload({ target: answer.upload, file, onProgress });
}

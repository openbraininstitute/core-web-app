import { split, trimStart } from 'es-toolkit/compat';

/**
 * get all route parts after the projectId given a full pathname.
 * @param fullPath – e.g. "/app/virtual-lab/{virtualLabId}/{projectId}/workflows/view/..."
 * @param ROOT_PATH – e.g. "/app/virtual-lab"
 * @returns string[] – array of segments after projectId (or empty array if invalid)
 */
export function getRouteSegmentsAfterWorkspace(fullPath: string, ROOT_PATH: string): string[] {
  if (!fullPath.startsWith(ROOT_PATH)) {
    return [];
  }

  const withoutRoot = trimStart(fullPath.slice(ROOT_PATH.length), '/');
  const segments = split(withoutRoot, '/').filter((seg) => seg.length > 0);

  if (segments.length < 3) {
    return [];
  }

  return segments.slice(2);
}

/** True for a project's home and every page below it. */
export function isProjectPath(fullPath: string, ROOT_PATH: string): boolean {
  if (!fullPath.startsWith(`${ROOT_PATH}/`)) return false;
  const [virtualLabId, projectId] = split(fullPath.slice(ROOT_PATH.length + 1), '/');
  return Boolean(virtualLabId && projectId);
}

const INTERNAL_ORIGIN = 'http://internal.local';

/** Parses a same-origin path (`/app/...?q`); returns null for absolute or protocol-relative URLs. */
export function parseInternalUrl(value: string | null | undefined): URL | null {
  if (!value?.startsWith('/') || !URL.canParse(value, INTERNAL_ORIGIN)) return null;
  const url = new URL(value, INTERNAL_ORIGIN);
  return url.origin === INTERNAL_ORIGIN ? url : null;
}

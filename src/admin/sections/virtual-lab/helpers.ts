import { match } from 'ts-pattern';

import { isUuid } from '@/features/data-grid/react/filters/id-tokens';

import { CourseStatus } from './api/admin-types';
import { LabSearchKind } from './types';

import type { AdminCourse } from './api/admin-types';
import type { TLabSearch } from './types';

export type CourseAction = 'edit' | 'activate' | 'provision' | 'transfer' | 'void' | 'delete';

export function courseActions(
  { status, last_drop_date: lastDropDate }: Pick<AdminCourse, 'status' | 'last_drop_date'>,
  now: Date
): CourseAction[] {
  const active = status === CourseStatus.Active;
  const actions: Array<CourseAction | false> = [
    status !== CourseStatus.Voided && 'edit',
    status === CourseStatus.Draft && 'activate',
    active && 'provision',
    active && new Date(lastDropDate) < now && 'transfer',
    status !== CourseStatus.Voided && 'void',
    !active && 'delete',
  ];
  return actions.filter((action) => action !== false);
}

const LINK = /^https?:\/\//i;
const LAB_PATH = '/app/virtual-lab/';

function linkIds(link: string) {
  try {
    const { pathname } = new URL(link);
    const start = pathname.indexOf(LAB_PATH);
    if (start === -1) return [];
    return pathname
      .slice(start + LAB_PATH.length)
      .split('/')
      .filter(isUuid)
      .map((id) => id.toLowerCase());
  } catch {
    return [];
  }
}

function linkSearch(link: string): TLabSearch {
  const [labId, projectId = null] = linkIds(link);
  return labId ? { kind: LabSearchKind.Link, labId, projectId } : { kind: LabSearchKind.BadLink };
}

/** Reads a search box's text as a lab or project id, an app link, or a name. */
export function parseLabSearch(text: string): TLabSearch {
  return match(text.trim())
    .when(isUuid, (value): TLabSearch => {
      const id = value.toLowerCase();
      return { kind: LabSearchKind.Id, labId: id, projectId: id };
    })
    .when((value) => LINK.test(value), linkSearch)
    .otherwise((query): TLabSearch => ({ kind: LabSearchKind.Name, query }));
}

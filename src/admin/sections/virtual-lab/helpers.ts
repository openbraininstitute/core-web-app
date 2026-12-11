import { match, P } from 'ts-pattern';

import { SubscriptionStatus } from '@/api/virtual-lab-svc/queries/types';
import { isUuid } from '@/features/data-grid/react/filters/id-tokens';

import { ADMIN_ROOT } from '../../routes';
import { formatDateTime } from '../../shared/format';
import { CourseStatus } from './api/admin-types';
import { LabSearchKind } from './types';

import type { SubscriptionType } from '@/api/virtual-lab-svc/queries/types';
import type { AdminCourse, AdminSubscription } from './api/admin-types';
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

const LINK = /^(https?:\/\/|[\w.-]+(:\d+)?\/app\/|\/app\/)/i;
const LINK_BASE = 'https://link.invalid';
const APP_LAB_PATH = '/app/virtual-lab/';
const ADMIN_LAB_PATH = `${ADMIN_ROOT}/virtual-labs/`;
const ADMIN_PROJECT_PATH = `${ADMIN_ROOT}/projects/`;

function idsAfter(pathname: string, prefix: string) {
  const start = pathname.indexOf(prefix);
  if (start === -1) return [];
  return pathname
    .slice(start + prefix.length)
    .split('/')
    .filter(isUuid)
    .map((id) => id.toLowerCase());
}

function linkSearch(link: string): TLabSearch {
  if (!URL.canParse(link, LINK_BASE)) return { kind: LabSearchKind.BadLink };
  const { pathname } = new URL(link, LINK_BASE);
  const [labId = null, projectId = null] = idsAfter(pathname, APP_LAB_PATH);
  const [adminLabId = null] = idsAfter(pathname, ADMIN_LAB_PATH);
  const [adminProjectId = null] = idsAfter(pathname, ADMIN_PROJECT_PATH);
  return match({ labId, adminLabId, adminProjectId })
    .with({ labId: P.string }, (): TLabSearch => ({ kind: LabSearchKind.Link, labId, projectId }))
    .with(
      { adminLabId: P.string },
      ({ adminLabId: id }): TLabSearch => ({
        kind: LabSearchKind.Link,
        labId: id,
        projectId: null,
      })
    )
    .with(
      { adminProjectId: P.string },
      ({ adminProjectId: id }): TLabSearch => ({
        kind: LabSearchKind.Link,
        labId: null,
        projectId: id,
      })
    )
    .otherwise((): TLabSearch => ({ kind: LabSearchKind.BadLink }));
}

/** Reads a search box's text as a lab or project id, a platform or admin link, or a name. */
export function parseLabSearch(text: string): TLabSearch {
  return match(text.trim())
    .when(isUuid, (value): TLabSearch => {
      const id = value.toLowerCase();
      return { kind: LabSearchKind.Id, labId: id, projectId: id };
    })
    .when((value) => LINK.test(value), linkSearch)
    .otherwise((query): TLabSearch => ({ kind: LabSearchKind.Name, query }));
}

export const LABS_HREF = `${ADMIN_ROOT}/virtual-labs`;

const PLAN_NAMES: Record<SubscriptionType, string> = {
  FREE: 'Free',
  PRO: 'Pro',
  PREMIUM: 'Premium',
};

/** The lab's active plan as one line; free plans never end, which the API stores as 9999. */
export function planText(subscriptions: AdminSubscription[]) {
  const active = subscriptions.find(({ status }) => status === SubscriptionStatus.ACTIVE);
  if (!active) return 'No active plan';
  const tier = active.tier ?? active.type;
  const name = PLAN_NAMES[tier as SubscriptionType] ?? tier;
  return active.current_period_end.startsWith('9999')
    ? name
    : `${name}, current period ends ${formatDateTime(active.current_period_end)}`;
}

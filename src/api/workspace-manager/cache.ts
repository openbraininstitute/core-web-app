/**
 * Normalized cache rules for the workspace manager schema.
 *
 * - Entities are keyed by `uuid` (not the Relay `id`): every route and every other OBI
 *   service names labs and projects by uuid, so `virtualLab(uuid:)` and `project(uuid:)`
 *   can be answered from the cache with no request (see `toEntity`).
 * - `Member` is a person *in one lab or project*: the same user has another role elsewhere,
 *   so it is never normalized (keyFields: false) and stays inside its parent's page.
 * - Lists are offset pages (`items`, `pageInfo`, `totalCount`; spec 03 §2.2). `offsetPage`
 *   merges every page into one list per filter and sort ("load more" screens); a screen
 *   reads its slice back by `offset` and `limit`, so numbered pages use the same rule.
 *
 * Pattern: Identity Map (normalized cache) with per-field merge policies.
 */
import type { FieldPolicy, TypePolicies } from '@apollo/client/cache';

type KeyArgs = FieldPolicy['keyArgs'];

type PageInfo = { offset: number; limit: number; hasNextPage: boolean; __typename?: string };

type OffsetPage = {
  __typename?: string;
  items: ReadonlyArray<unknown>;
  pageInfo?: PageInfo; // absent when the query did not select it
  totalCount?: number;
};

/** What the cache keeps for one list: every row seen, at its offset, and the list's length
 * once a last page told it. */
type MergedPages = OffsetPage & { end?: number };

/** The server's defaults (spec 03 §2.2), used when a query leaves them out. */
const DEFAULT_LIMIT = 20;

/**
 * One list per `keyArgs` (the filter and sort); each page lands at its `offset`.
 *
 * `read` answers `[offset, offset + limit)` from the merged rows, or `undefined` (a cache
 * miss, so Apollo asks the server) when a row in that range is missing. So:
 * - numbered pages: each page is fetched once, going back is free;
 * - "load more": `fetchMore({ variables: { offset: rows.length } })`, then grow the query's
 *   own `limit` by one page; the bigger range is then read from the cache, no request.
 *
 * A last page (no next page) sets the list's length and drops rows after it, so a list
 * that shrank on the server keeps no stale rows.
 */
export function offsetPage(
  keyArgs: KeyArgs = false
): FieldPolicy<MergedPages, OffsetPage, OffsetPage> {
  return {
    keyArgs,
    merge(existing, incoming, { args }) {
      const offset: number = args?.offset ?? 0;
      const items = existing ? existing.items.slice(0) : [];
      incoming.items.forEach((item, index) => {
        items[offset + index] = item;
      });
      let end = existing?.end;
      // Only a page that says "no next page" ends the list; a query that did not select
      // `pageInfo` tells us nothing, so it must not truncate rows.
      if (incoming.pageInfo?.hasNextPage === false) {
        end = offset + incoming.items.length;
        items.length = end;
      } else if (end !== undefined && items.length > end) {
        end = undefined; // the list grew since its last page was read
      }
      return {
        ...incoming,
        items,
        end,
        pageInfo: incoming.pageInfo ?? existing?.pageInfo,
        totalCount: incoming.totalCount ?? existing?.totalCount,
      };
    },
    read(existing, { args }) {
      if (!existing) return undefined;
      const offset: number = args?.offset ?? 0;
      const limit: number = args?.limit ?? DEFAULT_LIMIT;
      const { end } = existing;
      const wanted = end === undefined ? limit : Math.max(0, Math.min(limit, end - offset));
      const items = existing.items.slice(offset, offset + wanted);
      if (items.length < wanted || items.some((item) => item === undefined)) return undefined;
      const hasNextPage =
        end === undefined
          ? existing.items.length > offset + limit || existing.pageInfo?.hasNextPage === true
          : offset + limit < end;
      return {
        ...existing,
        items,
        pageInfo: existing.pageInfo && { ...existing.pageInfo, offset, limit, hasNextPage },
      };
    },
  };
}

/** `virtualLab(uuid:)` and `project(uuid:)` read a cached entity before asking the server. */
function toEntity(typename: string): FieldPolicy {
  return {
    read(existing, { args, toReference }) {
      return (
        existing ??
        (args?.uuid ? toReference({ __typename: typename, uuid: args.uuid }) : undefined)
      );
    },
  };
}

const byUuid = { keyFields: ['uuid'] } as const;
/** An object with no identity of its own: merged into the parent's copy, never replaced. */
const embedded = { keyFields: false, merge: true } as const;

export const typePolicies: TypePolicies = {
  Query: {
    fields: {
      virtualLab: toEntity('VirtualLab'),
      project: toEntity('Project'),
      virtualLabs: offsetPage(['filter', 'sort']),
      search: offsetPage(['query', 'kinds']),
    },
  },
  // One viewer per session: a singleton, so every query that selects `viewer` shares it.
  Viewer: {
    keyFields: [],
    fields: {
      projects: offsetPage(['filter', 'sort']),
      payments: offsetPage(['virtualLabUuid', 'kind']),
      invites: offsetPage(),
    },
  },
  VirtualLab: {
    ...byUuid,
    fields: {
      projects: offsetPage(['filter', 'sort']),
      members: offsetPage(),
      invites: offsetPage(['status']),
    },
  },
  Project: {
    ...byUuid,
    fields: {
      members: offsetPage(),
      invites: offsetPage(['status']),
      usageReports: offsetPage(),
    },
  },
  Course: {
    ...byUuid,
    fields: {
      enrolments: offsetPage(),
      seats: offsetPage(),
    },
  },
  Invite: byUuid,
  Enrolment: byUuid,
  Seat: byUuid,
  Payment: byUuid,
  Subscription: byUuid,
  Tier: byUuid,
  TierPrice: byUuid,
  BillingQuote: byUuid,
  Profile: byUuid,
  Country: { keyFields: ['code'] },
  // One status per feature for the one viewer, so the answer of `setOnboardingStatus`
  // updates every screen that shows it.
  OnboardingStatus: { keyFields: ['feature'] },
  UsageReport: { keyFields: ['jobId'] },
  Member: { keyFields: false },
  Balance: embedded,
  Preferences: embedded,
  UserMemberships: embedded,
  RecentWorkspace: embedded,
  PageInfo: embedded,
};

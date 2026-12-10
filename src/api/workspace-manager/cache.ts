import { match } from 'ts-pattern';

import type { FieldPolicy, TypePolicies } from '@apollo/client/cache';

type TKeyArgs = FieldPolicy['keyArgs'];

type TPageInfo = { offset: number; limit: number; hasNextPage: boolean; __typename?: string };

type TOffsetPage = {
  __typename?: string;
  items: ReadonlyArray<unknown>;
  pageInfo?: TPageInfo;
  totalCount?: number;
};

type TMergedPages = TOffsetPage & { end?: number };

const SERVER_DEFAULT_LIMIT = 20;
/** The server refuses a `limit` above this. */
export const MAX_PAGE_SIZE = 100;

export function offsetPage(
  keyArgs: TKeyArgs = false
): FieldPolicy<TMergedPages, TOffsetPage, TOffsetPage> {
  return {
    keyArgs,
    merge(existing, incoming, { args }) {
      const offset: number = args?.offset ?? 0;
      const items = existing ? existing.items.slice(0) : [];
      incoming.items.forEach((item, index) => {
        items[offset + index] = item;
      });
      const isLastPage = incoming.pageInfo?.hasNextPage === false;
      if (isLastPage) items.length = offset + incoming.items.length;
      const end = match(existing?.end)
        .when(
          () => isLastPage,
          () => items.length
        )
        .when(
          (known) => known !== undefined && items.length > known,
          () => undefined
        )
        .otherwise((known) => known);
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
      const limit: number = args?.limit ?? SERVER_DEFAULT_LIMIT;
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
  OnboardingStatus: { keyFields: ['feature'] },
  UsageReport: { keyFields: ['jobId'] },
  Member: { keyFields: false },
  Balance: embedded,
  Preferences: embedded,
  UserMemberships: embedded,
  RecentWorkspace: embedded,
  PageInfo: embedded,
};

/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type CourseStatus = 'ACTIVE' | 'DRAFT' | 'VOIDED';

export type ErrorCode =
  | 'BOOTSTRAP_RATE_LIMITED'
  | 'CARD_COUNTRY_MISMATCH'
  | 'CONFLICT'
  | 'COURSE_ALREADY_EXISTS'
  | 'COURSE_BUSY'
  | 'COURSE_DATES_INVALID'
  | 'COURSE_DROP_DATE_NOT_PASSED'
  | 'COURSE_DROP_DATE_PASSED'
  | 'COURSE_ENDED'
  | 'COURSE_INSTITUTION_MISMATCH'
  | 'COURSE_IS_ACTIVE'
  | 'COURSE_LAB_BUDGET_LOCKED'
  | 'COURSE_LAB_NOT_ALLOWED'
  | 'COURSE_NOT_ACTIVE'
  | 'COURSE_NOT_DRAFT'
  | 'COURSE_NOT_FOUND'
  | 'COURSE_NOT_STARTED'
  | 'CREDITS_INVALID'
  | 'CREDITS_NOT_APPLIED'
  | 'CREDIT_RATE_NOT_FOUND'
  | 'CREDIT_RATE_OVERLAPS'
  | 'CURRENCY_INVALID'
  | 'EMAIL_ALREADY_VERIFIED'
  | 'EMAIL_CHECK_RATE_LIMITED'
  | 'EMAIL_CODE_INVALID'
  | 'EMAIL_CODE_NOT_ACTIVE'
  | 'EMAIL_CODE_RATE_LIMITED'
  | 'EMAIL_VERIFY_RATE_LIMITED'
  | 'ENROLMENT_ALREADY_CLAIMED'
  | 'ENROLMENT_ALREADY_EXISTS'
  | 'ENROLMENT_DROPPED'
  | 'ENROLMENT_NOT_CLAIMED'
  | 'ENROLMENT_NOT_FOUND'
  | 'ENROLMENT_NOT_READY'
  | 'IDEMPOTENCY_KEY_INVALID'
  | 'IDEMPOTENCY_KEY_REQUIRED'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'INCIDENT_NOT_OPEN'
  | 'INSTITUTION_NAME_TAKEN'
  | 'INSTITUTION_NOT_FOUND'
  | 'INVITE_EXPIRED'
  | 'INVITE_NOT_FOUND'
  | 'INVITE_NOT_PENDING'
  | 'INVITE_RATE_LIMITED'
  | 'INVITE_TOKEN_INVALID'
  | 'LAST_ADMIN'
  | 'NOTHING_TO_UPDATE'
  | 'NOT_A_COURSE_LAB'
  | 'NOT_A_MEMBER'
  | 'OWNER_ALREADY_HAS_VIRTUAL_LAB'
  | 'OWNER_ROLE_LOCKED'
  | 'PAYMENT_DECLINED'
  | 'PAYMENT_PROVIDER_UNAVAILABLE'
  | 'PAYMENT_REJECTED'
  | 'PROFILE_EMAIL_TAKEN'
  | 'PROFILE_REQUIRED'
  | 'PROJECT_ALREADY_DELETED'
  | 'PROJECT_LIMIT_REACHED'
  | 'PROJECT_NAME_INVALID'
  | 'PROJECT_NAME_TAKEN'
  | 'PROJECT_NOT_DELETED'
  | 'PROJECT_NOT_FOUND'
  | 'PROJECT_NOT_READY'
  | 'PROMOTION_CODE_ALREADY_USED'
  | 'PROMOTION_CODE_EXHAUSTED'
  | 'PROMOTION_CODE_EXPIRED'
  | 'PROMOTION_CODE_NOT_FOUND'
  | 'PROMOTION_CODE_NOT_YET_VALID'
  | 'PROMOTION_CODE_OVERLAPS'
  | 'PROMOTION_MAX_USES_TOO_LOW'
  | 'PROMOTION_RATE_LIMITED'
  | 'PROMOTION_WINDOW_INVALID'
  | 'PROVISIONING_FAILED'
  | 'QUOTE_EXPIRED'
  | 'QUOTE_MISMATCH'
  | 'QUOTE_NOT_FOUND'
  | 'RUN_NOT_FAILED'
  | 'RUN_NOT_REPAIRABLE'
  | 'RUN_NOT_WAITING'
  | 'SEARCH_TEXT_INVALID'
  | 'SEATS_NOT_AVAILABLE'
  | 'SEAT_DROP_FAILED'
  | 'SEAT_HAS_NO_ENROLMENT'
  | 'SEAT_NOT_FOUND'
  | 'SELF_ROLE_CHANGE'
  | 'SUBSCRIPTION_ALREADY_ACTIVE'
  | 'SUBSCRIPTION_ALREADY_CANCELED'
  | 'SUBSCRIPTION_NOT_FOUND'
  | 'TIER_NOT_FOUND'
  | 'USER_NOT_FOUND'
  | 'VIRTUAL_LAB_DELETED'
  | 'VIRTUAL_LAB_HAS_COURSE'
  | 'VIRTUAL_LAB_NAME_INVALID'
  | 'VIRTUAL_LAB_NAME_TAKEN'
  | 'VIRTUAL_LAB_NOT_ACTIVE'
  | 'VIRTUAL_LAB_NOT_FOUND';

/** Role of a member. */
export type Role = 'ADMIN' | 'MEMBER' | 'WAITLISTED';

type UserErrorFields_BasicUserError_Fragment = {
  __typename: 'BasicUserError';
  code: ErrorCode;
  message: string;
  path: Array<string> | null;
} & { ' $fragmentName'?: 'UserErrorFields_BasicUserError_Fragment' };

type UserErrorFields_LimitExceededError_Fragment = {
  __typename: 'LimitExceededError';
  code: ErrorCode;
  message: string;
  path: Array<string> | null;
} & { ' $fragmentName'?: 'UserErrorFields_LimitExceededError_Fragment' };

export type UserErrorFieldsFragment =
  | UserErrorFields_BasicUserError_Fragment
  | UserErrorFields_LimitExceededError_Fragment;

export type WorkspaceMembershipQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
  withProject: boolean;
}>;

export type WorkspaceMembershipQuery = {
  viewer: { __typename: 'Viewer'; uuid: string };
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    ownerId: string;
    viewerRole: Role;
    course: {
      __typename: 'Course';
      uuid: string;
      status: CourseStatus;
      startDate: string;
      endDate: string;
      lastDropDate: string;
      creditsPerSeat: number;
    } | null;
  } | null;
  project?: { __typename: 'Project'; uuid: string; viewerRole: Role } | null;
};

export type ViewerMembershipsFragment = {
  __typename: 'UserMemberships';
  groups: Array<string>;
  virtualLabs: Array<{ __typename: 'UserLabMembership'; virtualLabUuid: string; role: Role }>;
  projects: Array<{
    __typename: 'UserProjectMembership';
    projectUuid: string;
    virtualLabUuid: string | null;
    role: Role;
  }>;
} & { ' $fragmentName'?: 'ViewerMembershipsFragment' };

export type ViewerMembershipsQueryVariables = Exact<{ [key: string]: never }>;

export type ViewerMembershipsQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    memberships: { __typename: 'UserMemberships' } & {
      ' $fragmentRefs'?: { ViewerMembershipsFragment: ViewerMembershipsFragment };
    };
  };
};

export const UserErrorFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'UserErrorFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'UserError' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'code' } },
          { kind: 'Field', name: { kind: 'Name', value: 'message' } },
          { kind: 'Field', name: { kind: 'Name', value: 'path' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UserErrorFieldsFragment, unknown>;
export const ViewerMembershipsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ViewerMemberships' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'UserMemberships' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'groups' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'virtualLabs' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'projects' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ViewerMembershipsFragment, unknown>;
export const WorkspaceMembershipDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'WorkspaceMembership' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'withProject' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Boolean' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'viewer' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'uuid' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'virtualLab' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'uuid' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'ownerId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'viewerRole' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'course' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'startDate' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endDate' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastDropDate' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'creditsPerSeat' } },
                    ],
                  },
                },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'project' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'uuid' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
              },
            ],
            directives: [
              {
                kind: 'Directive',
                name: { kind: 'Name', value: 'include' },
                arguments: [
                  {
                    kind: 'Argument',
                    name: { kind: 'Name', value: 'if' },
                    value: { kind: 'Variable', name: { kind: 'Name', value: 'withProject' } },
                  },
                ],
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'viewerRole' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<WorkspaceMembershipQuery, WorkspaceMembershipQueryVariables>;
export const ViewerMembershipsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ViewerMemberships' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'viewer' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'memberships' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'ViewerMemberships' },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ViewerMemberships' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'UserMemberships' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'groups' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'virtualLabs' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'projects' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ViewerMembershipsQuery, ViewerMembershipsQueryVariables>;

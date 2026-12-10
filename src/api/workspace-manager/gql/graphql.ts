/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type AcceptInviteInput = {
  /** The token from the emailed link. */
  token: string;
};

export type ActivateEnrolmentInput = {
  courseUuid: string;
};

export type AddressInput = {
  locality?: string | null | undefined;
  postalCode?: string | null | undefined;
  region?: string | null | undefined;
  street?: string | null | undefined;
};

export type AssignSeatsInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  courseUuid: string;
  students: Array<StudentInput>;
};

export type BillingAddressInput = {
  city?: string | null | undefined;
  country: string;
  line1?: string | null | undefined;
  line2?: string | null | undefined;
  name?: string | null | undefined;
  postalCode?: string | null | undefined;
  state?: string | null | undefined;
};

export type BillingFlow =
  | 'STANDALONE'
  | 'SUBSCRIPTION';

export type BillingInterval =
  | 'MONTH'
  | 'YEAR';

export type BootstrapProfileInput = {
  /** ISO 3166-1 alpha-2, e.g. CH. */
  country: string;
  email: string;
  firstName: string;
  lastName: string;
};

/** WAITING: the run needs a name from the user. */
export type BootstrapRunStatus =
  | 'COMPLETED'
  | 'FAILED'
  | 'PENDING'
  | 'RUNNING'
  | 'WAITING';

/** A step of the circle: identity, lab or project. */
export type BootstrapStep =
  | 'IDENTITY'
  | 'PROJECT'
  | 'VIRTUAL_LAB';

export type BootstrapStepStatus =
  | 'COMPLETED'
  | 'ERROR'
  | 'IN_PROGRESS'
  | 'PASSED'
  | 'RETRYABLE';

export type BootstrapWorkspaceInput = {
  /** Affiliation. */
  entity?: string | null | undefined;
  profile?: BootstrapProfileInput | null | undefined;
  /** Only after a VIRTUAL_LAB_NAME_TAKEN answer: the name the user chose. Omit to use the derived name. */
  virtualLabName?: string | null | undefined;
};

export type CancelInviteInput = {
  inviteUuid: string;
};

export type CancelSubscriptionInput = {
  reason?: string | null | undefined;
  subscriptionUuid: string;
};

export type ChangeMemberRoleInput = {
  /** Set for a project role. Omit for the lab role. */
  projectUuid?: string | null | undefined;
  /** ADMIN or MEMBER; any other role is BAD_USER_INPUT. */
  role: Role;
  userId: string;
  virtualLabUuid: string;
};

export type ClaimEnrolmentInput = {
  enrolmentUuid: string;
};

export type ConfirmEmailVerificationInput = {
  code: string;
  email: string;
  virtualLabUuid: string;
};

export type CourseStatus =
  | 'ACTIVE'
  | 'DRAFT'
  | 'VOIDED';

export type CreateBillingQuoteInput = {
  billingAddress: BillingAddressInput;
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  credits?: number | null | undefined;
  currency: string;
  flow: BillingFlow;
  interval?: BillingInterval | null | undefined;
  tier?: TierCode | null | undefined;
  virtualLabUuid: string;
};

export type CreateProjectInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  description?: string | null | undefined;
  name: string;
  virtualLabUuid: string;
};

export type CreateSetupIntentInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
};

export type CreateSubscriptionInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  paymentMethodId: string;
  quoteUuid: string;
  /** Also save the billing address in the user's profile. */
  syncBillingAddressToProfile?: boolean;
};

export type CreditPurchaseStatus =
  | 'PROCESSING'
  | 'REQUIRES_ACTION'
  | 'SUCCEEDED';

export type DropSeatsInput = {
  courseUuid: string;
  seatUuids: Array<string>;
};

export type EmailVerificationStatus =
  | 'CODE_SENT'
  | 'EXPIRED'
  | 'LOCKED'
  | 'NOT_MATCH'
  | 'REGISTERED'
  | 'VERIFIED'
  | 'WAITING';

/** Where an enrolment's project stands. */
export type EnrolmentState =
  | 'ACTIVE'
  | 'FAILED'
  | 'PROVISIONING';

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

export type InviteMemberInput = {
  email: string;
  /** Set to invite into a project. Omit for the lab. */
  projectUuid?: string | null | undefined;
  /** ADMIN or MEMBER; any other role is BAD_USER_INPUT. */
  role: Role;
  virtualLabUuid: string;
};

/** Life cycle of an invite. */
export type InviteStatus =
  | 'ACCEPTED'
  | 'CANCELED'
  | 'EXPIRED'
  | 'PENDING';

export type MoveProjectBudgetInput = {
  amount: string;
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  projectUuid: string;
};

export type OnboardingFeature =
  | 'SIMULATION_SPIKE_REPLAY'
  | 'WORKSPACE_DATA'
  | 'WORKSPACE_PROJECT'
  | 'WORKSPACE_WORKFLOW';

export type PaymentStatus =
  | 'FAILED'
  | 'PARTIALLY_REFUNDED'
  | 'PENDING'
  | 'REFUNDED'
  | 'SUCCEEDED';

export type ProjectOrder =
  | 'CREATED_AT'
  | 'NAME'
  | 'UPDATED_AT';

export type ProjectSort = {
  direction?: SortDirection;
  orderBy?: ProjectOrder;
};

export type PurchaseCreditsInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  paymentMethodId: string;
  quoteUuid: string;
  /** Also save the billing address in the user's profile. */
  syncBillingAddressToProfile?: boolean;
  virtualLabUuid: string;
};

export type RedeemPromotionCodeInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  code: string;
  virtualLabUuid: string;
};

export type RemoveMemberInput = {
  /** Set to remove from a project. Omit to remove from the lab. */
  projectUuid?: string | null | undefined;
  userId: string;
  virtualLabUuid: string;
};

export type RequestEmailVerificationCodeInput = {
  email: string;
  virtualLabUuid: string;
};

export type ResumeWorkspaceBootstrapInput = {
  projectName?: string | null | undefined;
  runId: string;
  virtualLabName?: string | null | undefined;
};

/** Role of a member. */
export type Role =
  | 'ADMIN'
  | 'MEMBER'
  | 'WAITLISTED';

/** What a drop request came to for one seat. */
export type SeatDropState =
  | 'DROPPED'
  | 'FAILED'
  | 'PROCESSING';

export type SetOnboardingStatusInput = {
  completed?: boolean | null | undefined;
  currentStep?: number | null | undefined;
  dismissed?: boolean | null | undefined;
  feature: OnboardingFeature;
};

export type SetRecentWorkspaceInput = {
  projectUuid: string;
  virtualLabUuid: string;
};

export type SortDirection =
  | 'ASC'
  | 'DESC';

export type SpeciesSelectionMode =
  | 'ALL'
  | 'FOCUSED';

export type StudentInput = {
  email: string;
  studentId: string;
};

export type SubscriptionKind =
  | 'FREE'
  | 'MANUAL'
  | 'PAID';

export type SubscriptionStatus =
  | 'ACTIVE'
  | 'CANCELED'
  | 'INCOMPLETE'
  | 'INCOMPLETE_EXPIRED'
  | 'PAST_DUE'
  | 'PAUSED'
  | 'TRIALING'
  | 'UNPAID';

export type TierCode =
  | 'FREE'
  | 'PREMIUM'
  | 'PRO';

export type UpdatePreferencesInput = {
  workspaceHierarchySpecies: WorkspaceHierarchySpeciesInput;
};

export type UpdateProfileInput = {
  address?: AddressInput | null | undefined;
  /** ISO 3166-1 alpha-2. */
  country: string;
  email: string;
  firstName: string;
  lastName: string;
  /** Also store the address on the Stripe customer. */
  syncBillingAddress?: boolean;
};

export type UpdateProjectInput = {
  description?: string | null | undefined;
  name?: string | null | undefined;
  projectUuid: string;
  virtualLabUuid: string;
};

export type UpdateVirtualLabInput = {
  description?: string | null | undefined;
  entity?: string | null | undefined;
  name?: string | null | undefined;
  referenceEmail?: string | null | undefined;
  virtualLabUuid: string;
};

export type WorkspaceHierarchySpeciesInput = {
  brainRegionId?: string | null | undefined;
  brainRegionName?: string | null | undefined;
  hierarchyId?: string | null | undefined;
  speciesName?: string | null | undefined;
  speciesSelectionMode?: SpeciesSelectionMode;
};

type UserErrorFields_BasicUserError_Fragment = { __typename: 'BasicUserError', code: ErrorCode, message: string, path: Array<string> | null } & { ' $fragmentName'?: 'UserErrorFields_BasicUserError_Fragment' };

type UserErrorFields_LimitExceededError_Fragment = { __typename: 'LimitExceededError', code: ErrorCode, message: string, path: Array<string> | null } & { ' $fragmentName'?: 'UserErrorFields_LimitExceededError_Fragment' };

export type UserErrorFieldsFragment =
  | UserErrorFields_BasicUserError_Fragment
  | UserErrorFields_LimitExceededError_Fragment
;

export type ClaimEnrolmentMutationVariables = Exact<{
  input: ClaimEnrolmentInput;
}>;


export type ClaimEnrolmentMutation = { claimEnrolment: { __typename: 'ClaimEnrolmentPayload', enrolment: { __typename: 'Enrolment', uuid: string, courseUuid: string, projectUuid: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type ClaimedEnrolmentCourseQueryVariables = Exact<{
  projectUuid: string;
}>;


export type ClaimedEnrolmentCourseQuery = { project: { __typename: 'Project', uuid: string, virtualLabUuid: string, virtualLab: { __typename: 'VirtualLab', uuid: string, name: string, course: { __typename: 'Course', uuid: string, startDate: string } | null } | null } | null };

export type EntityRedirectWorkspaceQueryVariables = Exact<{ [key: string]: never; }>;


export type EntityRedirectWorkspaceQuery = { viewer: { __typename: 'Viewer', recentWorkspace: { __typename: 'RecentWorkspace', virtualLabUuid: string, projectUuid: string } | null, ownedVirtualLab: { __typename: 'VirtualLab', uuid: string, projects: { __typename: 'ProjectPage', items: Array<{ __typename: 'Project', uuid: string }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null } };

export type CourseNotStartedQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
}>;


export type CourseNotStartedQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, course: { __typename: 'Course', uuid: string, startDate: string } | null } | null, project: { __typename: 'Project', uuid: string, name: string } | null };

export type CourseManagementQueryVariables = Exact<{
  virtualLabUuid: string;
  seatOffset?: number;
  seatLimit?: number;
  enrolmentOffset?: number;
  enrolmentLimit?: number;
}>;


export type CourseManagementQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, name: string, course: { __typename: 'Course', uuid: string, templateProjectUuid: string, startDate: string, endDate: string, lastDropDate: string, creditsPerSeat: number, seats: { __typename: 'SeatPage', items: Array<{ __typename: 'Seat', uuid: string, enrolmentUuid: string | null, previouslyDropped: boolean }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } }, enrolments: { __typename: 'EnrolmentPage', items: Array<{ __typename: 'Enrolment', uuid: string, projectUuid: string, seatUuid: string | null, contactEmail: string, studentId: string, claimedBy: string | null, isDropped: boolean, activatedAt: string | null, createdAt: string }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null } | null };

export type ProjectShellQueryVariables = Exact<{
  projectUuid: string;
}>;


export type ProjectShellQuery = { project: { __typename: 'Project', uuid: string, virtualLabUuid: string, name: string, description: string | null, viewerRole: Role } | null };

export type ProjectShellCourseQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type ProjectShellCourseQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, course: { __typename: 'Course', uuid: string, startDate: string } | null } | null };

export type ProjectShellActivateEnrolmentMutationVariables = Exact<{
  input: ActivateEnrolmentInput;
}>;


export type ProjectShellActivateEnrolmentMutation = { activateEnrolment: { __typename: 'ActivateEnrolmentPayload', errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type CancelSubscriptionMutationVariables = Exact<{
  input: CancelSubscriptionInput;
}>;


export type CancelSubscriptionMutation = { cancelSubscription: { __typename: 'CancelSubscriptionPayload', processing: boolean, subscription: { __typename: 'Subscription', uuid: string, tierCode: TierCode, kind: SubscriptionKind, status: SubscriptionStatus, cancelAtPeriodEnd: boolean, currentPeriodEnd: string | null } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type OwnedVirtualLabEmailQueryVariables = Exact<{ [key: string]: never; }>;


export type OwnedVirtualLabEmailQuery = { viewer: { __typename: 'Viewer', uuid: string, ownedVirtualLab: { __typename: 'VirtualLab', uuid: string, referenceEmailVerifiedAt: string | null } | null } };

export type ActivateEnrolmentMutationVariables = Exact<{
  input: ActivateEnrolmentInput;
}>;


export type ActivateEnrolmentMutation = { activateEnrolment: { __typename: 'ActivateEnrolmentPayload', enrolment: { __typename: 'Enrolment', uuid: string, activatedAt: string | null } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type ViewerHierarchyPreferenceQueryVariables = Exact<{ [key: string]: never; }>;


export type ViewerHierarchyPreferenceQuery = { viewer: { __typename: 'Viewer', uuid: string, preferences: { __typename: 'Preferences', workspaceHierarchySpecies: { __typename: 'WorkspaceHierarchySpecies', hierarchyId: string | null, speciesName: string | null, brainRegionId: string | null, brainRegionName: string | null, speciesSelectionMode: SpeciesSelectionMode } | null } } };

export type UpdateHierarchyPreferenceMutationVariables = Exact<{
  input: UpdatePreferencesInput;
}>;


export type UpdateHierarchyPreferenceMutation = { updatePreferences: { __typename: 'UpdatePreferencesPayload', preferences: { __typename: 'Preferences', workspaceHierarchySpecies: { __typename: 'WorkspaceHierarchySpecies', hierarchyId: string | null, speciesName: string | null, brainRegionId: string | null, brainRegionName: string | null, speciesSelectionMode: SpeciesSelectionMode } | null } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type CreditConversionQueryVariables = Exact<{
  credits: number;
  currency: string;
}>;


export type CreditConversionQuery = { creditConversion: { __typename: 'CreditConversion', credits: number, currency: string, discountPct: number, subtotalMinor: number } };

export type EmailVerificationStateQueryVariables = Exact<{
  virtualLabUuid: string;
  email: string;
}>;


export type EmailVerificationStateQuery = { emailVerificationState: { __typename: 'VerificationState', request: { __typename: 'VerificationStep', status: EmailVerificationStatus, remainingSeconds: number | null }, verify: { __typename: 'VerificationStep', status: EmailVerificationStatus, remainingSeconds: number | null, remainingAttempts: number } } };

export type RequestEmailVerificationCodeMutationVariables = Exact<{
  input: RequestEmailVerificationCodeInput;
}>;


export type RequestEmailVerificationCodeMutation = { requestEmailVerificationCode: { __typename: 'EmailVerificationPayload', status: EmailVerificationStatus | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type ConfirmEmailVerificationMutationVariables = Exact<{
  input: ConfirmEmailVerificationInput;
}>;


export type ConfirmEmailVerificationMutation = { confirmEmailVerification: { __typename: 'EmailVerificationPayload', status: EmailVerificationStatus | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type GradingLaunchQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type GradingLaunchQuery = { viewer: { __typename: 'Viewer', memberships: (
      { __typename: 'UserMemberships', projects: Array<{ __typename: 'UserProjectMembership', projectUuid: string, virtualLabUuid: string | null, name: string | null }> }
      & { ' $fragmentRefs'?: { 'ViewerMembershipsFragment': ViewerMembershipsFragment } }
    ) }, virtualLab: { __typename: 'VirtualLab', uuid: string, name: string, computeCell: string, course: { __typename: 'Course', uuid: string, templateProjectUuid: string } | null } | null };

export type GradingTemplateProjectQueryVariables = Exact<{
  projectUuid: string;
}>;


export type GradingTemplateProjectQuery = { project: { __typename: 'Project', uuid: string, name: string } | null };

export type LowCreditsLabAdminsQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type LowCreditsLabAdminsQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, members: { __typename: 'MemberPage', items: Array<{ __typename: 'Member', userId: string, email: string | null, role: Role }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null };

export type CourseStudentProjectsQueryVariables = Exact<{
  virtualLabUuid: string;
  offset: number;
}>;


export type CourseStudentProjectsQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, course: { __typename: 'Course', uuid: string, enrolments: { __typename: 'EnrolmentPage', items: Array<{ __typename: 'Enrolment', uuid: string, projectUuid: string }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null } | null };

export type NotebookLabQueryVariables = Exact<{
  uuid: string;
}>;


export type NotebookLabQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, computeCell: string, course: { __typename: 'Course', uuid: string, templateProjectUuid: string } | null } | null };

export type CreateBillingQuoteMutationVariables = Exact<{
  input: CreateBillingQuoteInput;
}>;


export type CreateBillingQuoteMutation = { createBillingQuote: { __typename: 'CreateBillingQuotePayload', quote: { __typename: 'BillingQuote', uuid: string, subtotalMinor: number, taxMinor: number, totalMinor: number, currency: string, taxCountry: string | null } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type PurchaseCreditsMutationVariables = Exact<{
  input: PurchaseCreditsInput;
}>;


export type PurchaseCreditsMutation = { purchaseCredits: { __typename: 'PurchaseCreditsPayload', purchase: { __typename: 'CreditPurchase', status: CreditPurchaseStatus, clientSecret: string | null } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type LabEmailVerificationQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type LabEmailVerificationQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, referenceEmailVerifiedAt: string | null } | null };

export type CreateSubscriptionMutationVariables = Exact<{
  input: CreateSubscriptionInput;
}>;


export type CreateSubscriptionMutation = { createSubscription: { __typename: 'CreateSubscriptionPayload', processing: boolean, subscription: { __typename: 'Subscription', uuid: string, tierCode: TierCode, kind: SubscriptionKind, status: SubscriptionStatus, cancelAtPeriodEnd: boolean, currentPeriodEnd: string | null } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type SubscriptionTiersQueryVariables = Exact<{ [key: string]: never; }>;


export type SubscriptionTiersQuery = { tiers: Array<{ __typename: 'Tier', uuid: string, code: TierCode, sanityId: string | null, prices: Array<{ __typename: 'TierPrice', uuid: string, interval: BillingInterval, currency: string, amountMinor: number, discountMinor: number }> }> };

export type SharedLinkRecentWorkspaceQueryVariables = Exact<{ [key: string]: never; }>;


export type SharedLinkRecentWorkspaceQuery = { viewer: { __typename: 'Viewer', recentWorkspace: { __typename: 'RecentWorkspace', virtualLabUuid: string, projectUuid: string } | null } };

export type SharedLinkProjectQueryVariables = Exact<{
  projectUuid: string;
}>;


export type SharedLinkProjectQuery = { project: { __typename: 'Project', uuid: string, virtualLabUuid: string } | null };

export type CreateSetupIntentMutationVariables = Exact<{
  input: CreateSetupIntentInput;
}>;


export type CreateSetupIntentMutation = { createSetupIntent: { __typename: 'CreateSetupIntentPayload', setupIntent: { __typename: 'SetupIntent', id: string, clientSecret: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type BillingAddressDefaultsQueryVariables = Exact<{ [key: string]: never; }>;


export type BillingAddressDefaultsQuery = { countries: Array<{ __typename: 'Country', code: string }>, viewer: { __typename: 'Viewer', uuid: string, profile: { __typename: 'Profile', uuid: string, firstName: string | null, lastName: string | null, country: string | null, address: { __typename: 'ProfileAddress', street: string | null, postalCode: string | null, locality: string | null, region: string | null } | null } | null } };

export type ActiveSubscriptionQueryVariables = Exact<{ [key: string]: never; }>;


export type ActiveSubscriptionQuery = { viewer: { __typename: 'Viewer', uuid: string, activeSubscription: { __typename: 'Subscription', uuid: string, tierCode: TierCode, kind: SubscriptionKind, status: SubscriptionStatus, cancelAtPeriodEnd: boolean, currentPeriodEnd: string | null } | null } };

export type ViewerOnboardingQueryVariables = Exact<{ [key: string]: never; }>;


export type ViewerOnboardingQuery = { viewer: { __typename: 'Viewer', uuid: string, onboarding: Array<{ __typename: 'OnboardingStatus', feature: OnboardingFeature, completed: boolean, dismissed: boolean }> } };

export type SetOnboardingStatusMutationVariables = Exact<{
  input: SetOnboardingStatusInput;
}>;


export type SetOnboardingStatusMutation = { setOnboardingStatus: { __typename: 'SetOnboardingStatusPayload', onboarding: Array<{ __typename: 'OnboardingStatus', feature: OnboardingFeature, completed: boolean, dismissed: boolean }>, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type WorkspaceMembershipQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
  withProject: boolean;
}>;


export type WorkspaceMembershipQuery = { viewer: { __typename: 'Viewer', uuid: string }, virtualLab: { __typename: 'VirtualLab', uuid: string, ownerId: string, viewerRole: Role, course: { __typename: 'Course', uuid: string, status: CourseStatus, startDate: string, endDate: string, lastDropDate: string, creditsPerSeat: number } | null } | null, project?: { __typename: 'Project', uuid: string, viewerRole: Role } | null };

export type ViewerMembershipsFragment = { __typename: 'UserMemberships', groups: Array<string>, virtualLabs: Array<{ __typename: 'UserLabMembership', virtualLabUuid: string, role: Role }>, projects: Array<{ __typename: 'UserProjectMembership', projectUuid: string, virtualLabUuid: string | null, role: Role }> } & { ' $fragmentName'?: 'ViewerMembershipsFragment' };

export type ViewerMembershipsQueryVariables = Exact<{ [key: string]: never; }>;


export type ViewerMembershipsQuery = { viewer: { __typename: 'Viewer', uuid: string, memberships: (
      { __typename: 'UserMemberships' }
      & { ' $fragmentRefs'?: { 'ViewerMembershipsFragment': ViewerMembershipsFragment } }
    ) } };

export type ResolveWorkspaceQueryVariables = Exact<{ [key: string]: never; }>;


export type ResolveWorkspaceQuery = { viewer: { __typename: 'Viewer', uuid: string, profile: { __typename: 'Profile', uuid: string, username: string, email: string | null, firstName: string | null, lastName: string | null, country: string | null } | null, ownedVirtualLab: { __typename: 'VirtualLab', uuid: string, name: string, projects: { __typename: 'ProjectPage', items: Array<{ __typename: 'Project', uuid: string, name: string }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null, recentWorkspace: { __typename: 'RecentWorkspace', virtualLabUuid: string, projectUuid: string } | null } };

export type WorkspaceSetupProjectNameAvailableQueryVariables = Exact<{
  virtualLabUuid: string;
  name: string;
}>;


export type WorkspaceSetupProjectNameAvailableQuery = { projectNameAvailable: boolean };

export type WorkspaceSetupRenameLabMutationVariables = Exact<{
  input: UpdateVirtualLabInput;
}>;


export type WorkspaceSetupRenameLabMutation = { updateVirtualLab: { __typename: 'UpdateVirtualLabPayload', virtualLab: { __typename: 'VirtualLab', uuid: string, name: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type WorkspaceSetupRenameProjectMutationVariables = Exact<{
  input: UpdateProjectInput;
}>;


export type WorkspaceSetupRenameProjectMutation = { updateProject: { __typename: 'UpdateProjectPayload', project: { __typename: 'Project', uuid: string, name: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type WorkspaceSetupRecentWorkspaceMutationVariables = Exact<{
  input: SetRecentWorkspaceInput;
}>;


export type WorkspaceSetupRecentWorkspaceMutation = { setRecentWorkspace: { __typename: 'SetRecentWorkspacePayload', recentWorkspace: { __typename: 'RecentWorkspace', virtualLabUuid: string, projectUuid: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type BootstrapRunFieldsFragment = { __typename: 'WorkspaceBootstrap', runId: string, status: BootstrapRunStatus, steps: Array<{ __typename: 'BootstrapStepEvent', step: BootstrapStep, status: BootstrapStepStatus, progress: number, message: string, errorCode: string | null, data: { __typename: 'BootstrapData', virtualLabUuid: string | null, virtualLabName: string | null, projectUuid: string | null, projectName: string | null } }> } & { ' $fragmentName'?: 'BootstrapRunFieldsFragment' };

export type WorkspaceSetupBootstrapMutationVariables = Exact<{
  input: BootstrapWorkspaceInput;
}>;


export type WorkspaceSetupBootstrapMutation = { bootstrapWorkspace: { __typename: 'BootstrapWorkspacePayload', bootstrap: (
      { __typename: 'WorkspaceBootstrap' }
      & { ' $fragmentRefs'?: { 'BootstrapRunFieldsFragment': BootstrapRunFieldsFragment } }
    ) | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type WorkspaceSetupResumeBootstrapMutationVariables = Exact<{
  input: ResumeWorkspaceBootstrapInput;
}>;


export type WorkspaceSetupResumeBootstrapMutation = { resumeWorkspaceBootstrap: { __typename: 'BootstrapWorkspacePayload', bootstrap: (
      { __typename: 'WorkspaceBootstrap' }
      & { ' $fragmentRefs'?: { 'BootstrapRunFieldsFragment': BootstrapRunFieldsFragment } }
    ) | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type WorkspaceSetupBootstrapRunQueryVariables = Exact<{
  runId: string;
}>;


export type WorkspaceSetupBootstrapRunQuery = { workspaceBootstrap: (
    { __typename: 'WorkspaceBootstrap' }
    & { ' $fragmentRefs'?: { 'BootstrapRunFieldsFragment': BootstrapRunFieldsFragment } }
  ) | null };

export type WorkspaceSetupLabNameAvailableQueryVariables = Exact<{
  name: string;
}>;


export type WorkspaceSetupLabNameAvailableQuery = { virtualLabNameAvailable: boolean };

export type FeedbackWorkspaceQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
  withProject: boolean;
}>;


export type FeedbackWorkspaceQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, name: string } | null, project?: { __typename: 'Project', uuid: string, name: string } | null };

export type InvitePageQueryVariables = Exact<{
  token: string;
}>;


export type InvitePageQuery = { inviteByToken: { __typename: 'Invite', uuid: string, virtualLabUuid: string, projectUuid: string | null, status: InviteStatus } | null };

export type InviteAcceptMutationVariables = Exact<{
  input: AcceptInviteInput;
}>;


export type InviteAcceptMutation = { acceptInvite: { __typename: 'AcceptInvitePayload', role: Role | null, invite: { __typename: 'Invite', uuid: string, virtualLabUuid: string, projectUuid: string | null, status: InviteStatus } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type InviteLabFirstProjectQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type InviteLabFirstProjectQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, projects: { __typename: 'ProjectPage', items: Array<{ __typename: 'Project', uuid: string }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null };

export type ProfileHeaderQueryVariables = Exact<{ [key: string]: never; }>;


export type ProfileHeaderQuery = { viewer: { __typename: 'Viewer', uuid: string, profile: { __typename: 'Profile', uuid: string, username: string, firstName: string | null, lastName: string | null } | null } };

export type SubscriptionInvoicesQueryVariables = Exact<{
  offset: number;
  limit: number;
}>;


export type SubscriptionInvoicesQuery = { viewer: { __typename: 'Viewer', uuid: string, payments: { __typename: 'PaymentPage', totalCount: number, items: Array<{ __typename: 'Payment', uuid: string, status: PaymentStatus, currency: string, amountPaidMinor: number, cardBrand: string | null, cardLast4: string | null, invoicePdfUrl: string | null, receiptUrl: string | null, periodStart: string | null, periodEnd: string | null }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } };

export type ProfileFormFragment = { __typename: 'Profile', uuid: string, username: string, email: string | null, firstName: string | null, lastName: string | null, country: string | null, address: { __typename: 'ProfileAddress', street: string | null, postalCode: string | null, locality: string | null, region: string | null } | null } & { ' $fragmentName'?: 'ProfileFormFragment' };

export type CountriesQueryVariables = Exact<{ [key: string]: never; }>;


export type CountriesQuery = { countries: Array<{ __typename: 'Country', code: string, name: string }> };

export type EmailAvailableQueryVariables = Exact<{
  email: string;
}>;


export type EmailAvailableQuery = { emailAvailable: boolean };

export type UpdateProfileMutationVariables = Exact<{
  input: UpdateProfileInput;
}>;


export type UpdateProfileMutation = { updateProfile: { __typename: 'UpdateProfilePayload', profile: (
      { __typename: 'Profile' }
      & { ' $fragmentRefs'?: { 'ProfileFormFragment': ProfileFormFragment } }
    ) | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type UserProfileQueryVariables = Exact<{ [key: string]: never; }>;


export type UserProfileQuery = { viewer: { __typename: 'Viewer', uuid: string, profile: (
      { __typename: 'Profile' }
      & { ' $fragmentRefs'?: { 'ProfileFormFragment': ProfileFormFragment } }
    ) | null } };

export type ProjectBalanceQueryVariables = Exact<{
  projectUuid: string;
}>;


export type ProjectBalanceQuery = { project: { __typename: 'Project', uuid: string, balance: { __typename: 'Balance', balance: string } | null } | null };

export type UpdateProjectDetailsMutationVariables = Exact<{
  input: UpdateProjectInput;
}>;


export type UpdateProjectDetailsMutation = { updateProject: { __typename: 'UpdateProjectPayload', project: { __typename: 'Project', uuid: string, name: string, description: string | null, updatedAt: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type AssignSeatsMutationVariables = Exact<{
  input: AssignSeatsInput;
}>;


export type AssignSeatsMutation = { assignSeats: { __typename: 'AssignSeatsPayload', assignments: Array<{ __typename: 'SeatAssignment', email: string, studentId: string, state: EnrolmentState, enrolment: { __typename: 'Enrolment', uuid: string, projectUuid: string } | null, error:
        | { __typename: 'BasicUserError', message: string }
        | { __typename: 'LimitExceededError', message: string }
       | null }>, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type ProjectCreationLabsQueryVariables = Exact<{ [key: string]: never; }>;


export type ProjectCreationLabsQuery = { virtualLabs: { __typename: 'VirtualLabPage', items: Array<{ __typename: 'VirtualLab', uuid: string, name: string }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } };

export type ProjectCreationNameAvailableQueryVariables = Exact<{
  virtualLabUuid: string;
  name: string;
}>;


export type ProjectCreationNameAvailableQuery = { projectNameAvailable: boolean };

export type ProjectCreationCreateMutationVariables = Exact<{
  input: CreateProjectInput;
}>;


export type ProjectCreationCreateMutation = { createProject: { __typename: 'CreateProjectPayload', project: { __typename: 'Project', uuid: string, virtualLabUuid: string, name: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type ProjectNameQueryVariables = Exact<{
  projectUuid: string;
}>;


export type ProjectNameQuery = { project: { __typename: 'Project', uuid: string, name: string } | null };

export type ProjectUsageReportsQueryVariables = Exact<{
  projectUuid: string;
  offset: number;
  limit: number;
}>;


export type ProjectUsageReportsQuery = { project: { __typename: 'Project', uuid: string, usageReports: { __typename: 'UsageReportPage', totalCount: number, items: Array<{ __typename: 'UsageReport', jobId: string, userId: string, subtype: string, startedAt: string | null, amount: string }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } | null } | null };

export type ProjectReportMembersQueryVariables = Exact<{
  projectUuid: string;
}>;


export type ProjectReportMembersQuery = { project: { __typename: 'Project', uuid: string, members: { __typename: 'MemberPage', items: Array<{ __typename: 'Member', userId: string, firstName: string | null, lastName: string | null }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null };

export type DropSeatsMutationVariables = Exact<{
  input: DropSeatsInput;
}>;


export type DropSeatsMutation = { dropSeats: { __typename: 'DropSeatsPayload', seats: Array<{ __typename: 'SeatDrop', seatUuid: string, state: SeatDropState }>, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type QuickAccessLabQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type QuickAccessLabQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, computeCell: string } | null };

export type TeamMemberFragment = { __typename: 'Member', userId: string, username: string, email: string | null, firstName: string | null, lastName: string | null, role: Role } & { ' $fragmentName'?: 'TeamMemberFragment' };

export type TeamInviteFragment = { __typename: 'Invite', uuid: string, email: string, role: Role, inviteeUserId: string | null } & { ' $fragmentName'?: 'TeamInviteFragment' };

export type ProjectTeamTitleQueryVariables = Exact<{
  projectUuid: string;
}>;


export type ProjectTeamTitleQuery = { project: { __typename: 'Project', uuid: string, name: string } | null };

export type ProjectTeamQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
}>;


export type ProjectTeamQuery = { project: { __typename: 'Project', uuid: string, ownerId: string, members: { __typename: 'MemberPage', items: Array<(
        { __typename: 'Member' }
        & { ' $fragmentRefs'?: { 'TeamMemberFragment': TeamMemberFragment } }
      )>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } }, invites: { __typename: 'InvitePage', items: Array<(
        { __typename: 'Invite' }
        & { ' $fragmentRefs'?: { 'TeamInviteFragment': TeamInviteFragment } }
      )>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null, virtualLab: { __typename: 'VirtualLab', uuid: string, ownerId: string, members: { __typename: 'MemberPage', items: Array<(
        { __typename: 'Member' }
        & { ' $fragmentRefs'?: { 'TeamMemberFragment': TeamMemberFragment } }
      )>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null };

export type TeamInviteMemberMutationVariables = Exact<{
  input: InviteMemberInput;
}>;


export type TeamInviteMemberMutation = { inviteMember: { __typename: 'InviteMemberPayload', invite: (
      { __typename: 'Invite' }
      & { ' $fragmentRefs'?: { 'TeamInviteFragment': TeamInviteFragment } }
    ) | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type TeamCancelInviteMutationVariables = Exact<{
  input: CancelInviteInput;
}>;


export type TeamCancelInviteMutation = { cancelInvite: { __typename: 'CancelInvitePayload', invite: { __typename: 'Invite', uuid: string, status: InviteStatus } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type TeamChangeMemberRoleMutationVariables = Exact<{
  input: ChangeMemberRoleInput;
}>;


export type TeamChangeMemberRoleMutation = { changeMemberRole: { __typename: 'ChangeMemberRolePayload', member: (
      { __typename: 'Member' }
      & { ' $fragmentRefs'?: { 'TeamMemberFragment': TeamMemberFragment } }
    ) | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type TeamRemoveMemberMutationVariables = Exact<{
  input: RemoveMemberInput;
}>;


export type TeamRemoveMemberMutation = { removeMember: { __typename: 'RemoveMemberPayload', removed: boolean, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type CreditsDistributionQueryVariables = Exact<{
  virtualLabUuid: string;
  offset: number;
  limit: number;
}>;


export type CreditsDistributionQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, projects: { __typename: 'ProjectPage', totalCount: number, items: Array<{ __typename: 'Project', uuid: string, name: string, balance: { __typename: 'Balance', balance: string } | null }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null };

export type TransferCreditsLabQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type TransferCreditsLabQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, name: string, balance: { __typename: 'Balance', balance: string } | null, projects: { __typename: 'ProjectPage', items: Array<{ __typename: 'Project', uuid: string, name: string }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null };

export type AssignProjectBudgetMutationVariables = Exact<{
  input: MoveProjectBudgetInput;
}>;


export type AssignProjectBudgetMutation = { assignProjectBudget: { __typename: 'MoveProjectBudgetPayload', processing: boolean, project: { __typename: 'Project', uuid: string, balance: { __typename: 'Balance', balance: string } | null } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type ReverseProjectBudgetMutationVariables = Exact<{
  input: MoveProjectBudgetInput;
}>;


export type ReverseProjectBudgetMutation = { reverseProjectBudget: { __typename: 'MoveProjectBudgetPayload', processing: boolean, project: { __typename: 'Project', uuid: string, balance: { __typename: 'Balance', balance: string } | null } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type LabPurchasesQueryVariables = Exact<{
  virtualLabUuid: string;
  offset: number;
  limit: number;
}>;


export type LabPurchasesQuery = { viewer: { __typename: 'Viewer', uuid: string, payments: { __typename: 'PaymentPage', totalCount: number, items: Array<{ __typename: 'Payment', uuid: string, status: PaymentStatus, currency: string, creditsPurchased: number | null, amountPaidMinor: number, amountSubtotalMinor: number | null, amountTaxMinor: number | null, amountTotalMinor: number | null, receiptUrl: string | null, invoicePdfUrl: string | null, paidAt: string | null }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } };

export type RedeemPromotionCodeMutationVariables = Exact<{
  input: RedeemPromotionCodeInput;
}>;


export type RedeemPromotionCodeMutation = { redeemPromotionCode: { __typename: 'RedeemPromotionCodePayload', processing: boolean, redemption: { __typename: 'PromotionRedemption', uuid: string, credits: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type VirtualLabBalanceQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type VirtualLabBalanceQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, balance: { __typename: 'Balance', balance: string } | null } | null };

export type LabOverviewQueryVariables = Exact<{
  uuid: string;
}>;


export type LabOverviewQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, name: string } | null };

export type UpdateLabOverviewMutationVariables = Exact<{
  input: UpdateVirtualLabInput;
}>;


export type UpdateLabOverviewMutation = { updateVirtualLab: { __typename: 'UpdateVirtualLabPayload', virtualLab: { __typename: 'VirtualLab', uuid: string, name: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type LabTeamQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type LabTeamQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, ownerId: string, members: { __typename: 'MemberPage', items: Array<(
        { __typename: 'Member' }
        & { ' $fragmentRefs'?: { 'TeamMemberFragment': TeamMemberFragment } }
      )>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } }, invites: { __typename: 'InvitePage', items: Array<(
        { __typename: 'Invite' }
        & { ' $fragmentRefs'?: { 'TeamInviteFragment': TeamInviteFragment } }
      )>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null };

export type SpaceManagerLabNameQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type SpaceManagerLabNameQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, name: string } | null };

export type SpaceManagerProjectNameQueryVariables = Exact<{
  projectUuid: string;
}>;


export type SpaceManagerProjectNameQuery = { project: { __typename: 'Project', uuid: string, name: string } | null };

export type SpaceManagerSetRecentWorkspaceMutationVariables = Exact<{
  input: SetRecentWorkspaceInput;
}>;


export type SpaceManagerSetRecentWorkspaceMutation = { setRecentWorkspace: { __typename: 'SetRecentWorkspacePayload', recentWorkspace: { __typename: 'RecentWorkspace', virtualLabUuid: string, projectUuid: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type SpaceManagerProjectOverviewQueryVariables = Exact<{
  projectUuid: string;
}>;


export type SpaceManagerProjectOverviewQuery = { project: { __typename: 'Project', uuid: string, name: string, description: string | null, updatedAt: string, virtualLab: { __typename: 'VirtualLab', uuid: string, name: string } | null } | null };

export type SpaceSwitcherLabFragment = { __typename: 'VirtualLab', uuid: string, name: string, viewerRole: Role, course: { __typename: 'Course', uuid: string, startDate: string, templateProjectUuid: string } | null } & { ' $fragmentName'?: 'SpaceSwitcherLabFragment' };

export type SpaceSwitcherQueryVariables = Exact<{ [key: string]: never; }>;


export type SpaceSwitcherQuery = { viewer: { __typename: 'Viewer', uuid: string, profile: { __typename: 'Profile', uuid: string, username: string, email: string | null, firstName: string | null, lastName: string | null } | null, ownedVirtualLab: { __typename: 'VirtualLab', uuid: string } | null }, virtualLabs: { __typename: 'VirtualLabPage', items: Array<(
      { __typename: 'VirtualLab', uuid: string, name: string }
      & { ' $fragmentRefs'?: { 'SpaceSwitcherLabFragment': SpaceSwitcherLabFragment } }
    )>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } };

export type SpaceSwitcherActiveProjectQueryVariables = Exact<{
  projectUuid: string;
}>;


export type SpaceSwitcherActiveProjectQuery = { project: { __typename: 'Project', uuid: string, name: string } | null };

export type SpaceSwitcherLabProjectsQueryVariables = Exact<{
  virtualLabUuid: string;
  sort: ProjectSort;
  offset: number;
  limit: number;
}>;


export type SpaceSwitcherLabProjectsQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, projects: { __typename: 'ProjectPage', items: Array<{ __typename: 'Project', uuid: string, name: string, updatedAt: string, viewerRole: Role }>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } } | null };

export type SpaceSwitcherActivateEnrolmentMutationVariables = Exact<{
  input: ActivateEnrolmentInput;
}>;


export type SpaceSwitcherActivateEnrolmentMutation = { activateEnrolment: { __typename: 'ActivateEnrolmentPayload', enrolment: { __typename: 'Enrolment', uuid: string, projectUuid: string } | null, errors: Array<
      | (
        { __typename: 'BasicUserError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_BasicUserError_Fragment': UserErrorFields_BasicUserError_Fragment } }
      )
      | (
        { __typename: 'LimitExceededError' }
        & { ' $fragmentRefs'?: { 'UserErrorFields_LimitExceededError_Fragment': UserErrorFields_LimitExceededError_Fragment } }
      )
    > } };

export type TopMenuLabQueryVariables = Exact<{
  virtualLabUuid: string;
}>;


export type TopMenuLabQuery = { virtualLab: { __typename: 'VirtualLab', uuid: string, viewerRole: Role, course: { __typename: 'Course', uuid: string, templateProjectUuid: string } | null } | null };

export const UserErrorFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<UserErrorFieldsFragment, unknown>;
export const ViewerMembershipsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ViewerMemberships"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserMemberships"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"groups"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabs"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}}]}}]} as unknown as DocumentNode<ViewerMembershipsFragment, unknown>;
export const BootstrapRunFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"BootstrapRunFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"WorkspaceBootstrap"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"runId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"steps"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"step"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"progress"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"errorCode"}},{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabName"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectName"}}]}}]}}]}}]} as unknown as DocumentNode<BootstrapRunFieldsFragment, unknown>;
export const ProfileFormFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ProfileForm"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Profile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"country"}},{"kind":"Field","name":{"kind":"Name","value":"address"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"street"}},{"kind":"Field","name":{"kind":"Name","value":"postalCode"}},{"kind":"Field","name":{"kind":"Name","value":"locality"}},{"kind":"Field","name":{"kind":"Name","value":"region"}}]}}]}}]} as unknown as DocumentNode<ProfileFormFragment, unknown>;
export const TeamMemberFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TeamMember"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Member"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}}]} as unknown as DocumentNode<TeamMemberFragment, unknown>;
export const TeamInviteFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TeamInvite"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Invite"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"inviteeUserId"}}]}}]} as unknown as DocumentNode<TeamInviteFragment, unknown>;
export const SpaceSwitcherLabFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SpaceSwitcherLab"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VirtualLab"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"viewerRole"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"startDate"}},{"kind":"Field","name":{"kind":"Name","value":"templateProjectUuid"}}]}}]}}]} as unknown as DocumentNode<SpaceSwitcherLabFragment, unknown>;
export const ClaimEnrolmentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ClaimEnrolment"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ClaimEnrolmentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"claimEnrolment"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"enrolment"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"courseUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<ClaimEnrolmentMutation, ClaimEnrolmentMutationVariables>;
export const ClaimedEnrolmentCourseDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ClaimedEnrolmentCourse"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"startDate"}}]}}]}}]}}]}}]} as unknown as DocumentNode<ClaimedEnrolmentCourseQuery, ClaimedEnrolmentCourseQueryVariables>;
export const EntityRedirectWorkspaceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"EntityRedirectWorkspace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"recentWorkspace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"ownedVirtualLab"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<EntityRedirectWorkspaceQuery, EntityRedirectWorkspaceQueryVariables>;
export const CourseNotStartedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CourseNotStarted"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"startDate"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<CourseNotStartedQuery, CourseNotStartedQueryVariables>;
export const CourseManagementDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CourseManagement"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"seatOffset"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},"defaultValue":{"kind":"IntValue","value":"0"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"seatLimit"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},"defaultValue":{"kind":"IntValue","value":"100"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"enrolmentOffset"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},"defaultValue":{"kind":"IntValue","value":"0"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"enrolmentLimit"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},"defaultValue":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"templateProjectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"startDate"}},{"kind":"Field","name":{"kind":"Name","value":"endDate"}},{"kind":"Field","name":{"kind":"Name","value":"lastDropDate"}},{"kind":"Field","name":{"kind":"Name","value":"creditsPerSeat"}},{"kind":"Field","name":{"kind":"Name","value":"seats"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"seatOffset"}}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"seatLimit"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"enrolmentUuid"}},{"kind":"Field","name":{"kind":"Name","value":"previouslyDropped"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"enrolments"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"enrolmentOffset"}}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"enrolmentLimit"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"seatUuid"}},{"kind":"Field","name":{"kind":"Name","value":"contactEmail"}},{"kind":"Field","name":{"kind":"Name","value":"studentId"}},{"kind":"Field","name":{"kind":"Name","value":"claimedBy"}},{"kind":"Field","name":{"kind":"Name","value":"isDropped"}},{"kind":"Field","name":{"kind":"Name","value":"activatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<CourseManagementQuery, CourseManagementQueryVariables>;
export const ProjectShellDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectShell"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"viewerRole"}}]}}]}}]} as unknown as DocumentNode<ProjectShellQuery, ProjectShellQueryVariables>;
export const ProjectShellCourseDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectShellCourse"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"startDate"}}]}}]}}]}}]} as unknown as DocumentNode<ProjectShellCourseQuery, ProjectShellCourseQueryVariables>;
export const ProjectShellActivateEnrolmentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ProjectShellActivateEnrolment"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ActivateEnrolmentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"activateEnrolment"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<ProjectShellActivateEnrolmentMutation, ProjectShellActivateEnrolmentMutationVariables>;
export const CancelSubscriptionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CancelSubscription"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CancelSubscriptionInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cancelSubscription"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"subscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"tierCode"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"cancelAtPeriodEnd"}},{"kind":"Field","name":{"kind":"Name","value":"currentPeriodEnd"}}]}},{"kind":"Field","name":{"kind":"Name","value":"processing"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<CancelSubscriptionMutation, CancelSubscriptionMutationVariables>;
export const OwnedVirtualLabEmailDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"OwnedVirtualLabEmail"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"ownedVirtualLab"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"referenceEmailVerifiedAt"}}]}}]}}]}}]} as unknown as DocumentNode<OwnedVirtualLabEmailQuery, OwnedVirtualLabEmailQueryVariables>;
export const ActivateEnrolmentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ActivateEnrolment"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ActivateEnrolmentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"activateEnrolment"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"enrolment"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"activatedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<ActivateEnrolmentMutation, ActivateEnrolmentMutationVariables>;
export const ViewerHierarchyPreferenceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ViewerHierarchyPreference"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"preferences"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"workspaceHierarchySpecies"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hierarchyId"}},{"kind":"Field","name":{"kind":"Name","value":"speciesName"}},{"kind":"Field","name":{"kind":"Name","value":"brainRegionId"}},{"kind":"Field","name":{"kind":"Name","value":"brainRegionName"}},{"kind":"Field","name":{"kind":"Name","value":"speciesSelectionMode"}}]}}]}}]}}]}}]} as unknown as DocumentNode<ViewerHierarchyPreferenceQuery, ViewerHierarchyPreferenceQueryVariables>;
export const UpdateHierarchyPreferenceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateHierarchyPreference"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdatePreferencesInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updatePreferences"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"preferences"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"workspaceHierarchySpecies"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hierarchyId"}},{"kind":"Field","name":{"kind":"Name","value":"speciesName"}},{"kind":"Field","name":{"kind":"Name","value":"brainRegionId"}},{"kind":"Field","name":{"kind":"Name","value":"brainRegionName"}},{"kind":"Field","name":{"kind":"Name","value":"speciesSelectionMode"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<UpdateHierarchyPreferenceMutation, UpdateHierarchyPreferenceMutationVariables>;
export const CreditConversionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CreditConversion"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"credits"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"currency"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"creditConversion"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"credits"},"value":{"kind":"Variable","name":{"kind":"Name","value":"credits"}}},{"kind":"Argument","name":{"kind":"Name","value":"currency"},"value":{"kind":"Variable","name":{"kind":"Name","value":"currency"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"credits"}},{"kind":"Field","name":{"kind":"Name","value":"currency"}},{"kind":"Field","name":{"kind":"Name","value":"discountPct"}},{"kind":"Field","name":{"kind":"Name","value":"subtotalMinor"}}]}}]}}]} as unknown as DocumentNode<CreditConversionQuery, CreditConversionQueryVariables>;
export const EmailVerificationStateDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"EmailVerificationState"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"email"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"emailVerificationState"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"virtualLabUuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"email"},"value":{"kind":"Variable","name":{"kind":"Name","value":"email"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"request"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"remainingSeconds"}}]}},{"kind":"Field","name":{"kind":"Name","value":"verify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"remainingSeconds"}},{"kind":"Field","name":{"kind":"Name","value":"remainingAttempts"}}]}}]}}]}}]} as unknown as DocumentNode<EmailVerificationStateQuery, EmailVerificationStateQueryVariables>;
export const RequestEmailVerificationCodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestEmailVerificationCode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RequestEmailVerificationCodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestEmailVerificationCode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<RequestEmailVerificationCodeMutation, RequestEmailVerificationCodeMutationVariables>;
export const ConfirmEmailVerificationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmEmailVerification"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmEmailVerificationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmEmailVerification"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<ConfirmEmailVerificationMutation, ConfirmEmailVerificationMutationVariables>;
export const GradingLaunchDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GradingLaunch"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"memberships"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ViewerMemberships"}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"computeCell"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"templateProjectUuid"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ViewerMemberships"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserMemberships"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"groups"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabs"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}}]}}]} as unknown as DocumentNode<GradingLaunchQuery, GradingLaunchQueryVariables>;
export const GradingTemplateProjectDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GradingTemplateProject"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<GradingTemplateProjectQuery, GradingTemplateProjectQueryVariables>;
export const LowCreditsLabAdminsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LowCreditsLabAdmins"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"members"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}}]} as unknown as DocumentNode<LowCreditsLabAdminsQuery, LowCreditsLabAdminsQueryVariables>;
export const CourseStudentProjectsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CourseStudentProjects"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"enrolments"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<CourseStudentProjectsQuery, CourseStudentProjectsQueryVariables>;
export const NotebookLabDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"NotebookLab"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"computeCell"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"templateProjectUuid"}}]}}]}}]}}]} as unknown as DocumentNode<NotebookLabQuery, NotebookLabQueryVariables>;
export const CreateBillingQuoteDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateBillingQuote"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateBillingQuoteInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createBillingQuote"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"quote"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"subtotalMinor"}},{"kind":"Field","name":{"kind":"Name","value":"taxMinor"}},{"kind":"Field","name":{"kind":"Name","value":"totalMinor"}},{"kind":"Field","name":{"kind":"Name","value":"currency"}},{"kind":"Field","name":{"kind":"Name","value":"taxCountry"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<CreateBillingQuoteMutation, CreateBillingQuoteMutationVariables>;
export const PurchaseCreditsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PurchaseCredits"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"PurchaseCreditsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"purchaseCredits"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"purchase"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"clientSecret"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<PurchaseCreditsMutation, PurchaseCreditsMutationVariables>;
export const LabEmailVerificationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LabEmailVerification"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"referenceEmailVerifiedAt"}}]}}]}}]} as unknown as DocumentNode<LabEmailVerificationQuery, LabEmailVerificationQueryVariables>;
export const CreateSubscriptionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateSubscription"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateSubscriptionInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createSubscription"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"subscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"tierCode"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"cancelAtPeriodEnd"}},{"kind":"Field","name":{"kind":"Name","value":"currentPeriodEnd"}}]}},{"kind":"Field","name":{"kind":"Name","value":"processing"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<CreateSubscriptionMutation, CreateSubscriptionMutationVariables>;
export const SubscriptionTiersDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SubscriptionTiers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"tiers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"sanityId"}},{"kind":"Field","name":{"kind":"Name","value":"prices"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"interval"}},{"kind":"Field","name":{"kind":"Name","value":"currency"}},{"kind":"Field","name":{"kind":"Name","value":"amountMinor"}},{"kind":"Field","name":{"kind":"Name","value":"discountMinor"}}]}}]}}]}}]} as unknown as DocumentNode<SubscriptionTiersQuery, SubscriptionTiersQueryVariables>;
export const SharedLinkRecentWorkspaceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SharedLinkRecentWorkspace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"recentWorkspace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}}]}}]}}]} as unknown as DocumentNode<SharedLinkRecentWorkspaceQuery, SharedLinkRecentWorkspaceQueryVariables>;
export const SharedLinkProjectDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SharedLinkProject"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}}]}}]}}]} as unknown as DocumentNode<SharedLinkProjectQuery, SharedLinkProjectQueryVariables>;
export const CreateSetupIntentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateSetupIntent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateSetupIntentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createSetupIntent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setupIntent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientSecret"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<CreateSetupIntentMutation, CreateSetupIntentMutationVariables>;
export const BillingAddressDefaultsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"BillingAddressDefaults"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"countries"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}}]}},{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"country"}},{"kind":"Field","name":{"kind":"Name","value":"address"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"street"}},{"kind":"Field","name":{"kind":"Name","value":"postalCode"}},{"kind":"Field","name":{"kind":"Name","value":"locality"}},{"kind":"Field","name":{"kind":"Name","value":"region"}}]}}]}}]}}]}}]} as unknown as DocumentNode<BillingAddressDefaultsQuery, BillingAddressDefaultsQueryVariables>;
export const ActiveSubscriptionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ActiveSubscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"activeSubscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"tierCode"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"cancelAtPeriodEnd"}},{"kind":"Field","name":{"kind":"Name","value":"currentPeriodEnd"}}]}}]}}]}}]} as unknown as DocumentNode<ActiveSubscriptionQuery, ActiveSubscriptionQueryVariables>;
export const ViewerOnboardingDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ViewerOnboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"feature"}},{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"dismissed"}}]}}]}}]}}]} as unknown as DocumentNode<ViewerOnboardingQuery, ViewerOnboardingQueryVariables>;
export const SetOnboardingStatusDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetOnboardingStatus"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetOnboardingStatusInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setOnboardingStatus"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"feature"}},{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"dismissed"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<SetOnboardingStatusMutation, SetOnboardingStatusMutationVariables>;
export const WorkspaceMembershipDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"WorkspaceMembership"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withProject"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"ownerId"}},{"kind":"Field","name":{"kind":"Name","value":"viewerRole"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"startDate"}},{"kind":"Field","name":{"kind":"Name","value":"endDate"}},{"kind":"Field","name":{"kind":"Name","value":"lastDropDate"}},{"kind":"Field","name":{"kind":"Name","value":"creditsPerSeat"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withProject"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"viewerRole"}}]}}]}}]} as unknown as DocumentNode<WorkspaceMembershipQuery, WorkspaceMembershipQueryVariables>;
export const ViewerMembershipsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ViewerMemberships"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"memberships"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ViewerMemberships"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ViewerMemberships"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserMemberships"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"groups"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabs"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}}]}}]} as unknown as DocumentNode<ViewerMembershipsQuery, ViewerMembershipsQueryVariables>;
export const ResolveWorkspaceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ResolveWorkspace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"country"}}]}},{"kind":"Field","name":{"kind":"Name","value":"ownedVirtualLab"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"recentWorkspace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}}]}}]}}]} as unknown as DocumentNode<ResolveWorkspaceQuery, ResolveWorkspaceQueryVariables>;
export const WorkspaceSetupProjectNameAvailableDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"WorkspaceSetupProjectNameAvailable"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"projectNameAvailable"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"virtualLabUuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"name"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}]}}]} as unknown as DocumentNode<WorkspaceSetupProjectNameAvailableQuery, WorkspaceSetupProjectNameAvailableQueryVariables>;
export const WorkspaceSetupRenameLabDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"WorkspaceSetupRenameLab"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateVirtualLabInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateVirtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<WorkspaceSetupRenameLabMutation, WorkspaceSetupRenameLabMutationVariables>;
export const WorkspaceSetupRenameProjectDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"WorkspaceSetupRenameProject"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateProjectInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateProject"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<WorkspaceSetupRenameProjectMutation, WorkspaceSetupRenameProjectMutationVariables>;
export const WorkspaceSetupRecentWorkspaceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"WorkspaceSetupRecentWorkspace"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetRecentWorkspaceInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setRecentWorkspace"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"recentWorkspace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<WorkspaceSetupRecentWorkspaceMutation, WorkspaceSetupRecentWorkspaceMutationVariables>;
export const WorkspaceSetupBootstrapDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"WorkspaceSetupBootstrap"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"BootstrapWorkspaceInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bootstrapWorkspace"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bootstrap"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"BootstrapRunFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"BootstrapRunFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"WorkspaceBootstrap"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"runId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"steps"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"step"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"progress"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"errorCode"}},{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabName"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectName"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<WorkspaceSetupBootstrapMutation, WorkspaceSetupBootstrapMutationVariables>;
export const WorkspaceSetupResumeBootstrapDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"WorkspaceSetupResumeBootstrap"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ResumeWorkspaceBootstrapInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resumeWorkspaceBootstrap"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bootstrap"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"BootstrapRunFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"BootstrapRunFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"WorkspaceBootstrap"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"runId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"steps"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"step"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"progress"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"errorCode"}},{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabName"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectName"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<WorkspaceSetupResumeBootstrapMutation, WorkspaceSetupResumeBootstrapMutationVariables>;
export const WorkspaceSetupBootstrapRunDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"WorkspaceSetupBootstrapRun"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"runId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"workspaceBootstrap"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"runId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"runId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"BootstrapRunFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"BootstrapRunFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"WorkspaceBootstrap"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"runId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"steps"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"step"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"progress"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"errorCode"}},{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabName"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectName"}}]}}]}}]}}]} as unknown as DocumentNode<WorkspaceSetupBootstrapRunQuery, WorkspaceSetupBootstrapRunQueryVariables>;
export const WorkspaceSetupLabNameAvailableDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"WorkspaceSetupLabNameAvailable"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabNameAvailable"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"name"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}]}}]} as unknown as DocumentNode<WorkspaceSetupLabNameAvailableQuery, WorkspaceSetupLabNameAvailableQueryVariables>;
export const FeedbackWorkspaceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FeedbackWorkspace"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withProject"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withProject"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<FeedbackWorkspaceQuery, FeedbackWorkspaceQueryVariables>;
export const InvitePageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"InvitePage"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"token"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inviteByToken"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"token"},"value":{"kind":"Variable","name":{"kind":"Name","value":"token"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<InvitePageQuery, InvitePageQueryVariables>;
export const InviteAcceptDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"InviteAccept"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AcceptInviteInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"acceptInvite"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"invite"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<InviteAcceptMutation, InviteAcceptMutationVariables>;
export const InviteLabFirstProjectDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"InviteLabFirstProject"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}}]} as unknown as DocumentNode<InviteLabFirstProjectQuery, InviteLabFirstProjectQueryVariables>;
export const ProfileHeaderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProfileHeader"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}}]}}]}}]}}]} as unknown as DocumentNode<ProfileHeaderQuery, ProfileHeaderQueryVariables>;
export const SubscriptionInvoicesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SubscriptionInvoices"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"payments"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"kind"},"value":{"kind":"EnumValue","value":"SUBSCRIPTION"}},{"kind":"Argument","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"currency"}},{"kind":"Field","name":{"kind":"Name","value":"amountPaidMinor"}},{"kind":"Field","name":{"kind":"Name","value":"cardBrand"}},{"kind":"Field","name":{"kind":"Name","value":"cardLast4"}},{"kind":"Field","name":{"kind":"Name","value":"invoicePdfUrl"}},{"kind":"Field","name":{"kind":"Name","value":"receiptUrl"}},{"kind":"Field","name":{"kind":"Name","value":"periodStart"}},{"kind":"Field","name":{"kind":"Name","value":"periodEnd"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}}]}}]} as unknown as DocumentNode<SubscriptionInvoicesQuery, SubscriptionInvoicesQueryVariables>;
export const CountriesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Countries"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"countries"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<CountriesQuery, CountriesQueryVariables>;
export const EmailAvailableDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"EmailAvailable"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"email"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"emailAvailable"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"email"},"value":{"kind":"Variable","name":{"kind":"Name","value":"email"}}}]}]}}]} as unknown as DocumentNode<EmailAvailableQuery, EmailAvailableQueryVariables>;
export const UpdateProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateProfile"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateProfileInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateProfile"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ProfileForm"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ProfileForm"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Profile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"country"}},{"kind":"Field","name":{"kind":"Name","value":"address"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"street"}},{"kind":"Field","name":{"kind":"Name","value":"postalCode"}},{"kind":"Field","name":{"kind":"Name","value":"locality"}},{"kind":"Field","name":{"kind":"Name","value":"region"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<UpdateProfileMutation, UpdateProfileMutationVariables>;
export const UserProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"UserProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ProfileForm"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ProfileForm"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Profile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"country"}},{"kind":"Field","name":{"kind":"Name","value":"address"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"street"}},{"kind":"Field","name":{"kind":"Name","value":"postalCode"}},{"kind":"Field","name":{"kind":"Name","value":"locality"}},{"kind":"Field","name":{"kind":"Name","value":"region"}}]}}]}}]} as unknown as DocumentNode<UserProfileQuery, UserProfileQueryVariables>;
export const ProjectBalanceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectBalance"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"balance"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}}]}}]} as unknown as DocumentNode<ProjectBalanceQuery, ProjectBalanceQueryVariables>;
export const UpdateProjectDetailsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateProjectDetails"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateProjectInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateProject"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<UpdateProjectDetailsMutation, UpdateProjectDetailsMutationVariables>;
export const AssignSeatsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AssignSeats"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssignSeatsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assignSeats"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assignments"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"studentId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"enrolment"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"error"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<AssignSeatsMutation, AssignSeatsMutationVariables>;
export const ProjectCreationLabsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectCreationLabs"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabs"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"filter"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"role"},"value":{"kind":"EnumValue","value":"ADMIN"}}]}},{"kind":"Argument","name":{"kind":"Name","value":"sort"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"OWNER"}},{"kind":"ObjectField","name":{"kind":"Name","value":"direction"},"value":{"kind":"EnumValue","value":"DESC"}}]}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]} as unknown as DocumentNode<ProjectCreationLabsQuery, ProjectCreationLabsQueryVariables>;
export const ProjectCreationNameAvailableDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectCreationNameAvailable"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"projectNameAvailable"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"virtualLabUuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"name"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}]}}]} as unknown as DocumentNode<ProjectCreationNameAvailableQuery, ProjectCreationNameAvailableQueryVariables>;
export const ProjectCreationCreateDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ProjectCreationCreate"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateProjectInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createProject"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<ProjectCreationCreateMutation, ProjectCreationCreateMutationVariables>;
export const ProjectNameDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectName"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<ProjectNameQuery, ProjectNameQueryVariables>;
export const ProjectUsageReportsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectUsageReports"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"usageReports"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"jobId"}},{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"subtype"}},{"kind":"Field","name":{"kind":"Name","value":"startedAt"}},{"kind":"Field","name":{"kind":"Name","value":"amount"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}}]}}]} as unknown as DocumentNode<ProjectUsageReportsQuery, ProjectUsageReportsQueryVariables>;
export const ProjectReportMembersDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectReportMembers"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"members"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}}]} as unknown as DocumentNode<ProjectReportMembersQuery, ProjectReportMembersQueryVariables>;
export const DropSeatsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DropSeats"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DropSeatsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"dropSeats"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"seats"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"seatUuid"}},{"kind":"Field","name":{"kind":"Name","value":"state"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<DropSeatsMutation, DropSeatsMutationVariables>;
export const QuickAccessLabDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"QuickAccessLab"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"computeCell"}}]}}]}}]} as unknown as DocumentNode<QuickAccessLabQuery, QuickAccessLabQueryVariables>;
export const ProjectTeamTitleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectTeamTitle"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<ProjectTeamTitleQuery, ProjectTeamTitleQueryVariables>;
export const ProjectTeamDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ProjectTeam"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"ownerId"}},{"kind":"Field","name":{"kind":"Name","value":"members"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TeamMember"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"invites"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TeamInvite"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"ownerId"}},{"kind":"Field","name":{"kind":"Name","value":"members"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TeamMember"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TeamMember"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Member"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TeamInvite"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Invite"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"inviteeUserId"}}]}}]} as unknown as DocumentNode<ProjectTeamQuery, ProjectTeamQueryVariables>;
export const TeamInviteMemberDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"TeamInviteMember"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"InviteMemberInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inviteMember"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"invite"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TeamInvite"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TeamInvite"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Invite"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"inviteeUserId"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<TeamInviteMemberMutation, TeamInviteMemberMutationVariables>;
export const TeamCancelInviteDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"TeamCancelInvite"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CancelInviteInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cancelInvite"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"invite"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<TeamCancelInviteMutation, TeamCancelInviteMutationVariables>;
export const TeamChangeMemberRoleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"TeamChangeMemberRole"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ChangeMemberRoleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"changeMemberRole"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"member"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TeamMember"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TeamMember"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Member"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<TeamChangeMemberRoleMutation, TeamChangeMemberRoleMutationVariables>;
export const TeamRemoveMemberDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"TeamRemoveMember"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RemoveMemberInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeMember"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removed"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<TeamRemoveMemberMutation, TeamRemoveMemberMutationVariables>;
export const CreditsDistributionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CreditsDistribution"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"balance"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}}]}}]} as unknown as DocumentNode<CreditsDistributionQuery, CreditsDistributionQueryVariables>;
export const TransferCreditsLabDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"TransferCreditsLab"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"balance"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}}]} as unknown as DocumentNode<TransferCreditsLabQuery, TransferCreditsLabQueryVariables>;
export const AssignProjectBudgetDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AssignProjectBudget"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MoveProjectBudgetInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assignProjectBudget"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"balance"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"processing"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<AssignProjectBudgetMutation, AssignProjectBudgetMutationVariables>;
export const ReverseProjectBudgetDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReverseProjectBudget"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MoveProjectBudgetInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reverseProjectBudget"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"balance"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"processing"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<ReverseProjectBudgetMutation, ReverseProjectBudgetMutationVariables>;
export const LabPurchasesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LabPurchases"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"payments"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"virtualLabUuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"kind"},"value":{"kind":"EnumValue","value":"STANDALONE"}},{"kind":"Argument","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"currency"}},{"kind":"Field","name":{"kind":"Name","value":"creditsPurchased"}},{"kind":"Field","name":{"kind":"Name","value":"amountPaidMinor"}},{"kind":"Field","name":{"kind":"Name","value":"amountSubtotalMinor"}},{"kind":"Field","name":{"kind":"Name","value":"amountTaxMinor"}},{"kind":"Field","name":{"kind":"Name","value":"amountTotalMinor"}},{"kind":"Field","name":{"kind":"Name","value":"receiptUrl"}},{"kind":"Field","name":{"kind":"Name","value":"invoicePdfUrl"}},{"kind":"Field","name":{"kind":"Name","value":"paidAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}}]}}]} as unknown as DocumentNode<LabPurchasesQuery, LabPurchasesQueryVariables>;
export const RedeemPromotionCodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RedeemPromotionCode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RedeemPromotionCodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"redeemPromotionCode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"redemption"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"credits"}}]}},{"kind":"Field","name":{"kind":"Name","value":"processing"}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<RedeemPromotionCodeMutation, RedeemPromotionCodeMutationVariables>;
export const VirtualLabBalanceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"VirtualLabBalance"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"balance"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}}]}}]} as unknown as DocumentNode<VirtualLabBalanceQuery, VirtualLabBalanceQueryVariables>;
export const LabOverviewDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LabOverview"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<LabOverviewQuery, LabOverviewQueryVariables>;
export const UpdateLabOverviewDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateLabOverview"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateVirtualLabInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateVirtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<UpdateLabOverviewMutation, UpdateLabOverviewMutationVariables>;
export const LabTeamDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LabTeam"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"ownerId"}},{"kind":"Field","name":{"kind":"Name","value":"members"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TeamMember"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"invites"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TeamInvite"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TeamMember"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Member"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"role"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TeamInvite"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Invite"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"inviteeUserId"}}]}}]} as unknown as DocumentNode<LabTeamQuery, LabTeamQueryVariables>;
export const SpaceManagerLabNameDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SpaceManagerLabName"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<SpaceManagerLabNameQuery, SpaceManagerLabNameQueryVariables>;
export const SpaceManagerProjectNameDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SpaceManagerProjectName"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<SpaceManagerProjectNameQuery, SpaceManagerProjectNameQueryVariables>;
export const SpaceManagerSetRecentWorkspaceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SpaceManagerSetRecentWorkspace"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetRecentWorkspaceInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setRecentWorkspace"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"recentWorkspace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLabUuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<SpaceManagerSetRecentWorkspaceMutation, SpaceManagerSetRecentWorkspaceMutationVariables>;
export const SpaceManagerProjectOverviewDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SpaceManagerProjectOverview"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]}}]} as unknown as DocumentNode<SpaceManagerProjectOverviewQuery, SpaceManagerProjectOverviewQueryVariables>;
export const SpaceSwitcherDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SpaceSwitcher"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"viewer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"username"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"ownedVirtualLab"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"virtualLabs"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"sort"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"OWNER"}},{"kind":"ObjectField","name":{"kind":"Name","value":"direction"},"value":{"kind":"EnumValue","value":"ASC"}}]}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"SpaceSwitcherLab"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SpaceSwitcherLab"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VirtualLab"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"viewerRole"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"startDate"}},{"kind":"Field","name":{"kind":"Name","value":"templateProjectUuid"}}]}}]}}]} as unknown as DocumentNode<SpaceSwitcherQuery, SpaceSwitcherQueryVariables>;
export const SpaceSwitcherActiveProjectDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SpaceSwitcherActiveProject"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"project"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"projectUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<SpaceSwitcherActiveProjectQuery, SpaceSwitcherActiveProjectQueryVariables>;
export const SpaceSwitcherLabProjectsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SpaceSwitcherLabProjects"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ProjectSort"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"projects"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"sort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}},{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"viewerRole"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}}]}}]} as unknown as DocumentNode<SpaceSwitcherLabProjectsQuery, SpaceSwitcherLabProjectsQueryVariables>;
export const SpaceSwitcherActivateEnrolmentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SpaceSwitcherActivateEnrolment"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ActivateEnrolmentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"activateEnrolment"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"enrolment"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"projectUuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"errors"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UserErrorFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UserErrorFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UserError"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"path"}}]}}]} as unknown as DocumentNode<SpaceSwitcherActivateEnrolmentMutation, SpaceSwitcherActivateEnrolmentMutationVariables>;
export const TopMenuLabDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"TopMenuLab"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"virtualLab"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"virtualLabUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"viewerRole"}},{"kind":"Field","name":{"kind":"Name","value":"course"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"templateProjectUuid"}}]}}]}}]}}]} as unknown as DocumentNode<TopMenuLabQuery, TopMenuLabQueryVariables>;
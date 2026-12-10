import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type TAcceptInviteInput = {
  /** The token from the emailed link. */
  token: string;
};

export type TActivateEnrolmentInput = {
  courseUuid: string;
};

export type TAddressInput = {
  locality?: string | null | undefined;
  postalCode?: string | null | undefined;
  region?: string | null | undefined;
  street?: string | null | undefined;
};

export type TAssignSeatsInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  courseUuid: string;
  students: Array<TStudentInput>;
};

export type TBillingAddressInput = {
  city?: string | null | undefined;
  country: string;
  line1?: string | null | undefined;
  line2?: string | null | undefined;
  name?: string | null | undefined;
  postalCode?: string | null | undefined;
  state?: string | null | undefined;
};

export type TBillingFlow = 'STANDALONE' | 'SUBSCRIPTION';

export type TBillingInterval = 'MONTH' | 'YEAR';

export type TBootstrapProfileInput = {
  /** ISO 3166-1 alpha-2, e.g. CH. */
  country: string;
  email: string;
  firstName: string;
  lastName: string;
};

/** WAITING: the run needs a name from the user. */
export type TBootstrapRunStatus = 'COMPLETED' | 'FAILED' | 'PENDING' | 'RUNNING' | 'WAITING';

/** A step of the circle: identity, lab or project. */
export type TBootstrapStep = 'IDENTITY' | 'PROJECT' | 'VIRTUAL_LAB';

export type TBootstrapStepStatus = 'COMPLETED' | 'ERROR' | 'IN_PROGRESS' | 'PASSED' | 'RETRYABLE';

export type TBootstrapWorkspaceInput = {
  /** Affiliation. */
  entity?: string | null | undefined;
  profile?: TBootstrapProfileInput | null | undefined;
  /** Only after a VIRTUAL_LAB_NAME_TAKEN answer: the name the user chose. Omit to use the derived name. */
  virtualLabName?: string | null | undefined;
};

export type TCancelInviteInput = {
  inviteUuid: string;
};

export type TCancelSubscriptionInput = {
  reason?: string | null | undefined;
  subscriptionUuid: string;
};

export type TChangeMemberRoleInput = {
  /** Set for a project role. Omit for the lab role. */
  projectUuid?: string | null | undefined;
  /** ADMIN or MEMBER; any other role is BAD_USER_INPUT. */
  role: TRole;
  userId: string;
  virtualLabUuid: string;
};

export type TClaimEnrolmentInput = {
  enrolmentUuid: string;
};

export type TConfirmEmailVerificationInput = {
  code: string;
  email: string;
  virtualLabUuid: string;
};

export type TCourseStatus = 'ACTIVE' | 'DRAFT' | 'VOIDED';

export type TCreateBillingQuoteInput = {
  billingAddress: TBillingAddressInput;
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  credits?: number | null | undefined;
  currency: string;
  flow: TBillingFlow;
  interval?: TBillingInterval | null | undefined;
  tier?: TTierCode | null | undefined;
  virtualLabUuid: string;
};

export type TCreateProjectInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  description?: string | null | undefined;
  name: string;
  virtualLabUuid: string;
};

export type TCreateSetupIntentInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
};

export type TCreateSubscriptionInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  paymentMethodId: string;
  quoteUuid: string;
  /** Also save the billing address in the user's profile. */
  syncBillingAddressToProfile?: boolean;
};

export type TCreditPurchaseStatus = 'PROCESSING' | 'REQUIRES_ACTION' | 'SUCCEEDED';

export type TDropSeatsInput = {
  courseUuid: string;
  seatUuids: Array<string>;
};

export type TEmailVerificationStatus =
  | 'CODE_SENT'
  | 'EXPIRED'
  | 'LOCKED'
  | 'NOT_MATCH'
  | 'REGISTERED'
  | 'VERIFIED'
  | 'WAITING';

/** Where an enrolment's project stands. */
export type TEnrolmentState = 'ACTIVE' | 'FAILED' | 'PROVISIONING';

export type TErrorCode =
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

export type TInviteMemberInput = {
  email: string;
  /** Set to invite into a project. Omit for the lab. */
  projectUuid?: string | null | undefined;
  /** ADMIN or MEMBER; any other role is BAD_USER_INPUT. */
  role: TRole;
  virtualLabUuid: string;
};

/** Life cycle of an invite. */
export type TInviteStatus = 'ACCEPTED' | 'CANCELED' | 'EXPIRED' | 'PENDING';

export type TMoveProjectBudgetInput = {
  amount: string;
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  projectUuid: string;
};

export type TOnboardingFeature =
  | 'SIMULATION_SPIKE_REPLAY'
  | 'WORKSPACE_DATA'
  | 'WORKSPACE_PROJECT'
  | 'WORKSPACE_WORKFLOW';

export type TPaymentStatus = 'FAILED' | 'PARTIALLY_REFUNDED' | 'PENDING' | 'REFUNDED' | 'SUCCEEDED';

export type TProjectOrder = 'CREATED_AT' | 'NAME' | 'UPDATED_AT';

export type TProjectSort = {
  direction?: TSortDirection;
  orderBy?: TProjectOrder;
};

export type TPurchaseCreditsInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  paymentMethodId: string;
  quoteUuid: string;
  /** Also save the billing address in the user's profile. */
  syncBillingAddressToProfile?: boolean;
  virtualLabUuid: string;
};

export type TRedeemPromotionCodeInput = {
  /** UUIDv7 idempotency key, if no header can be sent. */
  clientMutationId?: string | null | undefined;
  code: string;
  virtualLabUuid: string;
};

export type TRemoveMemberInput = {
  /** Set to remove from a project. Omit to remove from the lab. */
  projectUuid?: string | null | undefined;
  userId: string;
  virtualLabUuid: string;
};

export type TRequestEmailVerificationCodeInput = {
  email: string;
  virtualLabUuid: string;
};

export type TResumeWorkspaceBootstrapInput = {
  projectName?: string | null | undefined;
  runId: string;
  virtualLabName?: string | null | undefined;
};

/** Role of a member. */
export type TRole = 'ADMIN' | 'MEMBER' | 'WAITLISTED';

/** What a drop request came to for one seat. */
export type TSeatDropState = 'DROPPED' | 'FAILED' | 'PROCESSING';

export type TSetOnboardingStatusInput = {
  completed?: boolean | null | undefined;
  currentStep?: number | null | undefined;
  dismissed?: boolean | null | undefined;
  feature: TOnboardingFeature;
};

export type TSetRecentWorkspaceInput = {
  projectUuid: string;
  virtualLabUuid: string;
};

export type TSortDirection = 'ASC' | 'DESC';

export type TSpeciesSelectionMode = 'ALL' | 'FOCUSED';

export type TStudentInput = {
  email: string;
  studentId: string;
};

export type TSubscriptionKind = 'FREE' | 'MANUAL' | 'PAID';

export type TSubscriptionStatus =
  | 'ACTIVE'
  | 'CANCELED'
  | 'INCOMPLETE'
  | 'INCOMPLETE_EXPIRED'
  | 'PAST_DUE'
  | 'PAUSED'
  | 'TRIALING'
  | 'UNPAID';

export type TTierCode = 'FREE' | 'PREMIUM' | 'PRO';

export type TUpdatePreferencesInput = {
  workspaceHierarchySpecies: TWorkspaceHierarchySpeciesInput;
};

export type TUpdateProfileInput = {
  address?: TAddressInput | null | undefined;
  /** ISO 3166-1 alpha-2. */
  country: string;
  email: string;
  firstName: string;
  lastName: string;
  /** Also store the address on the Stripe customer. */
  syncBillingAddress?: boolean;
};

export type TUpdateProjectInput = {
  description?: string | null | undefined;
  name?: string | null | undefined;
  projectUuid: string;
  virtualLabUuid: string;
};

export type TUpdateVirtualLabInput = {
  description?: string | null | undefined;
  entity?: string | null | undefined;
  name?: string | null | undefined;
  referenceEmail?: string | null | undefined;
  virtualLabUuid: string;
};

export type TWorkspaceHierarchySpeciesInput = {
  brainRegionId?: string | null | undefined;
  brainRegionName?: string | null | undefined;
  hierarchyId?: string | null | undefined;
  speciesName?: string | null | undefined;
  speciesSelectionMode?: TSpeciesSelectionMode;
};

export type TCancelSubscriptionMutationVariables = Exact<{
  input: TCancelSubscriptionInput;
}>;

export type TCancelSubscriptionMutation = {
  cancelSubscription: {
    __typename: 'CancelSubscriptionPayload';
    processing: boolean;
    subscription: {
      __typename: 'Subscription';
      uuid: string;
      tierCode: TTierCode;
      kind: TSubscriptionKind;
      status: TSubscriptionStatus;
      cancelAtPeriodEnd: boolean;
      currentPeriodEnd: string | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TCreditConversionQueryVariables = Exact<{
  credits: number;
  currency: string;
}>;

export type TCreditConversionQuery = {
  creditConversion: {
    __typename: 'CreditConversion';
    credits: number;
    currency: string;
    discountPct: number;
    subtotalMinor: number;
  };
};

export type TCreateBillingQuoteMutationVariables = Exact<{
  input: TCreateBillingQuoteInput;
}>;

export type TCreateBillingQuoteMutation = {
  createBillingQuote: {
    __typename: 'CreateBillingQuotePayload';
    quote: {
      __typename: 'BillingQuote';
      uuid: string;
      subtotalMinor: number;
      taxMinor: number;
      totalMinor: number;
      currency: string;
      taxCountry: string | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TPurchaseCreditsMutationVariables = Exact<{
  input: TPurchaseCreditsInput;
}>;

export type TPurchaseCreditsMutation = {
  purchaseCredits: {
    __typename: 'PurchaseCreditsPayload';
    purchase: {
      __typename: 'CreditPurchase';
      status: TCreditPurchaseStatus;
      clientSecret: string | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TCreateSubscriptionMutationVariables = Exact<{
  input: TCreateSubscriptionInput;
}>;

export type TCreateSubscriptionMutation = {
  createSubscription: {
    __typename: 'CreateSubscriptionPayload';
    processing: boolean;
    subscription: {
      __typename: 'Subscription';
      uuid: string;
      tierCode: TTierCode;
      kind: TSubscriptionKind;
      status: TSubscriptionStatus;
      cancelAtPeriodEnd: boolean;
      currentPeriodEnd: string | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TSubscriptionTiersQueryVariables = Exact<{ [key: string]: never }>;

export type TSubscriptionTiersQuery = {
  tiers: Array<{
    __typename: 'Tier';
    uuid: string;
    code: TTierCode;
    sanityId: string | null;
    prices: Array<{
      __typename: 'TierPrice';
      uuid: string;
      interval: TBillingInterval;
      currency: string;
      amountMinor: number;
      discountMinor: number;
    }>;
  }>;
};

export type TCreateSetupIntentMutationVariables = Exact<{
  input: TCreateSetupIntentInput;
}>;

export type TCreateSetupIntentMutation = {
  createSetupIntent: {
    __typename: 'CreateSetupIntentPayload';
    setupIntent: { __typename: 'SetupIntent'; id: string; clientSecret: string } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TActiveSubscriptionQueryVariables = Exact<{ [key: string]: never }>;

export type TActiveSubscriptionQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    activeSubscription: {
      __typename: 'Subscription';
      uuid: string;
      tierCode: TTierCode;
      kind: TSubscriptionKind;
      status: TSubscriptionStatus;
      cancelAtPeriodEnd: boolean;
      currentPeriodEnd: string | null;
    } | null;
  };
};

export type TSubscriptionInvoicesQueryVariables = Exact<{
  offset: number;
  limit: number;
}>;

export type TSubscriptionInvoicesQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    payments: {
      __typename: 'PaymentPage';
      totalCount: number;
      items: Array<{
        __typename: 'Payment';
        uuid: string;
        status: TPaymentStatus;
        currency: string;
        amountPaidMinor: number;
        cardBrand: string | null;
        cardLast4: string | null;
        invoicePdfUrl: string | null;
        receiptUrl: string | null;
        periodStart: string | null;
        periodEnd: string | null;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  };
};

export type TLabPurchasesQueryVariables = Exact<{
  virtualLabUuid: string;
  offset: number;
  limit: number;
}>;

export type TLabPurchasesQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    payments: {
      __typename: 'PaymentPage';
      totalCount: number;
      items: Array<{
        __typename: 'Payment';
        uuid: string;
        status: TPaymentStatus;
        currency: string;
        creditsPurchased: number | null;
        amountPaidMinor: number;
        amountSubtotalMinor: number | null;
        amountTaxMinor: number | null;
        amountTotalMinor: number | null;
        receiptUrl: string | null;
        invoicePdfUrl: string | null;
        paidAt: string | null;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  };
};

export type TClaimEnrolmentMutationVariables = Exact<{
  input: TClaimEnrolmentInput;
}>;

export type TClaimEnrolmentMutation = {
  claimEnrolment: {
    __typename: 'ClaimEnrolmentPayload';
    enrolment: {
      __typename: 'Enrolment';
      uuid: string;
      courseUuid: string;
      projectUuid: string;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TClaimedEnrolmentCourseQueryVariables = Exact<{
  projectUuid: string;
}>;

export type TClaimedEnrolmentCourseQuery = {
  project: {
    __typename: 'Project';
    uuid: string;
    virtualLabUuid: string;
    virtualLab: {
      __typename: 'VirtualLab';
      uuid: string;
      name: string;
      course: { __typename: 'Course'; uuid: string; startDate: string } | null;
    } | null;
  } | null;
};

export type TCourseNotStartedQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
}>;

export type TCourseNotStartedQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    course: { __typename: 'Course'; uuid: string; startDate: string } | null;
  } | null;
  project: { __typename: 'Project'; uuid: string; name: string } | null;
};

export type TCourseManagementQueryVariables = Exact<{
  virtualLabUuid: string;
  seatOffset?: number;
  seatLimit?: number;
  enrolmentOffset?: number;
  enrolmentLimit?: number;
}>;

export type TCourseManagementQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    name: string;
    course: {
      __typename: 'Course';
      uuid: string;
      templateProjectUuid: string;
      startDate: string;
      endDate: string;
      lastDropDate: string;
      creditsPerSeat: number;
      seats: {
        __typename: 'SeatPage';
        items: Array<{
          __typename: 'Seat';
          uuid: string;
          enrolmentUuid: string | null;
          previouslyDropped: boolean;
        }>;
        pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
      };
      enrolments: {
        __typename: 'EnrolmentPage';
        items: Array<{
          __typename: 'Enrolment';
          uuid: string;
          projectUuid: string;
          seatUuid: string | null;
          contactEmail: string;
          studentId: string;
          claimedBy: string | null;
          isDropped: boolean;
          activatedAt: string | null;
          createdAt: string;
        }>;
        pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
      };
    } | null;
  } | null;
};

export type TProjectShellCourseQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TProjectShellCourseQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    course: { __typename: 'Course'; uuid: string; startDate: string } | null;
  } | null;
};

export type TActivateEnrolmentMutationVariables = Exact<{
  input: TActivateEnrolmentInput;
}>;

export type TActivateEnrolmentMutation = {
  activateEnrolment: {
    __typename: 'ActivateEnrolmentPayload';
    enrolment: {
      __typename: 'Enrolment';
      uuid: string;
      projectUuid: string;
      activatedAt: string | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TCourseStudentProjectsQueryVariables = Exact<{
  virtualLabUuid: string;
  offset: number;
}>;

export type TCourseStudentProjectsQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    course: {
      __typename: 'Course';
      uuid: string;
      enrolments: {
        __typename: 'EnrolmentPage';
        items: Array<{ __typename: 'Enrolment'; uuid: string; projectUuid: string }>;
        pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
      };
    } | null;
  } | null;
};

export type TAssignSeatsMutationVariables = Exact<{
  input: TAssignSeatsInput;
}>;

export type TAssignSeatsMutation = {
  assignSeats: {
    __typename: 'AssignSeatsPayload';
    assignments: Array<{
      __typename: 'SeatAssignment';
      email: string;
      studentId: string;
      state: TEnrolmentState;
      enrolment: { __typename: 'Enrolment'; uuid: string; projectUuid: string } | null;
      error:
        | { __typename: 'BasicUserError'; message: string }
        | { __typename: 'LimitExceededError'; message: string }
        | null;
    }>;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TDropSeatsMutationVariables = Exact<{
  input: TDropSeatsInput;
}>;

export type TDropSeatsMutation = {
  dropSeats: {
    __typename: 'DropSeatsPayload';
    seats: Array<{ __typename: 'SeatDrop'; seatUuid: string; state: TSeatDropState }>;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TProjectBalanceQueryVariables = Exact<{
  projectUuid: string;
}>;

export type TProjectBalanceQuery = {
  project: {
    __typename: 'Project';
    uuid: string;
    balance: { __typename: 'Balance'; balance: string } | null;
  } | null;
};

export type TProjectUsageReportsQueryVariables = Exact<{
  projectUuid: string;
  offset: number;
  limit: number;
}>;

export type TProjectUsageReportsQuery = {
  project: {
    __typename: 'Project';
    uuid: string;
    usageReports: {
      __typename: 'UsageReportPage';
      totalCount: number;
      items: Array<{
        __typename: 'UsageReport';
        jobId: string;
        userId: string;
        subtype: string;
        startedAt: string | null;
        amount: string;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    } | null;
  } | null;
};

export type TCreditsDistributionQueryVariables = Exact<{
  virtualLabUuid: string;
  offset: number;
  limit: number;
}>;

export type TCreditsDistributionQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    projects: {
      __typename: 'ProjectPage';
      totalCount: number;
      items: Array<{
        __typename: 'Project';
        uuid: string;
        name: string;
        balance: { __typename: 'Balance'; balance: string } | null;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
};

export type TTransferCreditsLabQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TTransferCreditsLabQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    name: string;
    balance: { __typename: 'Balance'; balance: string } | null;
    projects: {
      __typename: 'ProjectPage';
      items: Array<{ __typename: 'Project'; uuid: string; name: string }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
};

export type TAssignProjectBudgetMutationVariables = Exact<{
  input: TMoveProjectBudgetInput;
}>;

export type TAssignProjectBudgetMutation = {
  assignProjectBudget: {
    __typename: 'MoveProjectBudgetPayload';
    processing: boolean;
    project: {
      __typename: 'Project';
      uuid: string;
      balance: { __typename: 'Balance'; balance: string } | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TReverseProjectBudgetMutationVariables = Exact<{
  input: TMoveProjectBudgetInput;
}>;

export type TReverseProjectBudgetMutation = {
  reverseProjectBudget: {
    __typename: 'MoveProjectBudgetPayload';
    processing: boolean;
    project: {
      __typename: 'Project';
      uuid: string;
      balance: { __typename: 'Balance'; balance: string } | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TRedeemPromotionCodeMutationVariables = Exact<{
  input: TRedeemPromotionCodeInput;
}>;

export type TRedeemPromotionCodeMutation = {
  redeemPromotionCode: {
    __typename: 'RedeemPromotionCodePayload';
    processing: boolean;
    redemption: { __typename: 'PromotionRedemption'; uuid: string; credits: string } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TVirtualLabBalanceQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TVirtualLabBalanceQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    balance: { __typename: 'Balance'; balance: string } | null;
  } | null;
};

export type TOwnedVirtualLabEmailQueryVariables = Exact<{ [key: string]: never }>;

export type TOwnedVirtualLabEmailQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    ownedVirtualLab: {
      __typename: 'VirtualLab';
      uuid: string;
      referenceEmailVerifiedAt: string | null;
    } | null;
  };
};

export type TEmailVerificationStateQueryVariables = Exact<{
  virtualLabUuid: string;
  email: string;
}>;

export type TEmailVerificationStateQuery = {
  emailVerificationState: {
    __typename: 'VerificationState';
    request: {
      __typename: 'VerificationStep';
      status: TEmailVerificationStatus;
      remainingSeconds: number | null;
    };
    verify: {
      __typename: 'VerificationStep';
      status: TEmailVerificationStatus;
      remainingSeconds: number | null;
      remainingAttempts: number;
    };
  };
};

export type TRequestEmailVerificationCodeMutationVariables = Exact<{
  input: TRequestEmailVerificationCodeInput;
}>;

export type TRequestEmailVerificationCodeMutation = {
  requestEmailVerificationCode: {
    __typename: 'EmailVerificationPayload';
    status: TEmailVerificationStatus | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TConfirmEmailVerificationMutationVariables = Exact<{
  input: TConfirmEmailVerificationInput;
}>;

export type TConfirmEmailVerificationMutation = {
  confirmEmailVerification: {
    __typename: 'EmailVerificationPayload';
    status: TEmailVerificationStatus | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TLabEmailVerificationQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TLabEmailVerificationQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    referenceEmailVerifiedAt: string | null;
  } | null;
};

export type TBillingAddressDefaultsQueryVariables = Exact<{ [key: string]: never }>;

export type TBillingAddressDefaultsQuery = {
  countries: Array<{ __typename: 'Country'; code: string }>;
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    profile: {
      __typename: 'Profile';
      uuid: string;
      firstName: string | null;
      lastName: string | null;
      country: string | null;
      address: {
        __typename: 'ProfileAddress';
        street: string | null;
        postalCode: string | null;
        locality: string | null;
        region: string | null;
      } | null;
    } | null;
  };
};

export type TProfileHeaderQueryVariables = Exact<{ [key: string]: never }>;

export type TProfileHeaderQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    profile: {
      __typename: 'Profile';
      uuid: string;
      username: string;
      firstName: string | null;
      lastName: string | null;
    } | null;
  };
};

export type TProfileFormFragment = {
  __typename: 'Profile';
  uuid: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  country: string | null;
  address: {
    __typename: 'ProfileAddress';
    street: string | null;
    postalCode: string | null;
    locality: string | null;
    region: string | null;
  } | null;
};

export type TCountriesQueryVariables = Exact<{ [key: string]: never }>;

export type TCountriesQuery = {
  countries: Array<{ __typename: 'Country'; code: string; name: string }>;
};

export type TEmailAvailableQueryVariables = Exact<{
  email: string;
}>;

export type TEmailAvailableQuery = { emailAvailable: boolean };

export type TUpdateProfileMutationVariables = Exact<{
  input: TUpdateProfileInput;
}>;

export type TUpdateProfileMutation = {
  updateProfile: {
    __typename: 'UpdateProfilePayload';
    profile: {
      __typename: 'Profile';
      uuid: string;
      username: string;
      email: string | null;
      firstName: string | null;
      lastName: string | null;
      country: string | null;
      address: {
        __typename: 'ProfileAddress';
        street: string | null;
        postalCode: string | null;
        locality: string | null;
        region: string | null;
      } | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TUserProfileQueryVariables = Exact<{ [key: string]: never }>;

export type TUserProfileQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    profile: {
      __typename: 'Profile';
      uuid: string;
      username: string;
      email: string | null;
      firstName: string | null;
      lastName: string | null;
      country: string | null;
      address: {
        __typename: 'ProfileAddress';
        street: string | null;
        postalCode: string | null;
        locality: string | null;
        region: string | null;
      } | null;
    } | null;
  };
};

export type TProjectShellQueryVariables = Exact<{
  projectUuid: string;
}>;

export type TProjectShellQuery = {
  project: {
    __typename: 'Project';
    uuid: string;
    virtualLabUuid: string;
    name: string;
    description: string | null;
    viewerRole: TRole;
  } | null;
};

export type TGradingLaunchQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TGradingLaunchQuery = {
  viewer: {
    __typename: 'Viewer';
    memberships: {
      __typename: 'UserMemberships';
      groups: Array<string>;
      projects: Array<{
        __typename: 'UserProjectMembership';
        projectUuid: string;
        virtualLabUuid: string | null;
        name: string | null;
        role: TRole;
      }>;
      virtualLabs: Array<{ __typename: 'UserLabMembership'; virtualLabUuid: string; role: TRole }>;
    };
  };
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    name: string;
    computeCell: string;
    course: { __typename: 'Course'; uuid: string; templateProjectUuid: string } | null;
  } | null;
};

export type TProjectNameQueryVariables = Exact<{
  projectUuid: string;
}>;

export type TProjectNameQuery = {
  project: { __typename: 'Project'; uuid: string; name: string } | null;
};

export type TProjectNameAvailableQueryVariables = Exact<{
  virtualLabUuid: string;
  name: string;
}>;

export type TProjectNameAvailableQuery = { projectNameAvailable: boolean };

export type TUpdateProjectNameMutationVariables = Exact<{
  input: TUpdateProjectInput;
}>;

export type TUpdateProjectNameMutation = {
  updateProject: {
    __typename: 'UpdateProjectPayload';
    project: { __typename: 'Project'; uuid: string; name: string } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TUpdateProjectDetailsMutationVariables = Exact<{
  input: TUpdateProjectInput;
}>;

export type TUpdateProjectDetailsMutation = {
  updateProject: {
    __typename: 'UpdateProjectPayload';
    project: {
      __typename: 'Project';
      uuid: string;
      name: string;
      description: string | null;
      updatedAt: string;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TAdminVirtualLabsQueryVariables = Exact<{ [key: string]: never }>;

export type TAdminVirtualLabsQuery = {
  virtualLabs: {
    __typename: 'VirtualLabPage';
    items: Array<{ __typename: 'VirtualLab'; uuid: string; name: string }>;
    pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
  };
};

export type TCreateProjectMutationVariables = Exact<{
  input: TCreateProjectInput;
}>;

export type TCreateProjectMutation = {
  createProject: {
    __typename: 'CreateProjectPayload';
    project: { __typename: 'Project'; uuid: string; virtualLabUuid: string; name: string } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TSpaceManagerProjectOverviewQueryVariables = Exact<{
  projectUuid: string;
}>;

export type TSpaceManagerProjectOverviewQuery = {
  project: {
    __typename: 'Project';
    uuid: string;
    name: string;
    description: string | null;
    updatedAt: string;
    virtualLab: { __typename: 'VirtualLab'; uuid: string; name: string } | null;
  } | null;
};

type TUserErrorFields_BasicUserError_Fragment = {
  __typename: 'BasicUserError';
  code: TErrorCode;
  message: string;
  path: Array<string> | null;
};

type TUserErrorFields_LimitExceededError_Fragment = {
  __typename: 'LimitExceededError';
  code: TErrorCode;
  message: string;
  path: Array<string> | null;
};

export type TUserErrorFieldsFragment =
  | TUserErrorFields_BasicUserError_Fragment
  | TUserErrorFields_LimitExceededError_Fragment;

export type TLowCreditsLabAdminsQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TLowCreditsLabAdminsQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    members: {
      __typename: 'MemberPage';
      items: Array<{ __typename: 'Member'; userId: string; email: string | null; role: TRole }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
};

export type TInvitePageQueryVariables = Exact<{
  token: string;
}>;

export type TInvitePageQuery = {
  inviteByToken: {
    __typename: 'Invite';
    uuid: string;
    virtualLabUuid: string;
    projectUuid: string | null;
    status: TInviteStatus;
  } | null;
};

export type TAcceptInviteMutationVariables = Exact<{
  input: TAcceptInviteInput;
}>;

export type TAcceptInviteMutation = {
  acceptInvite: {
    __typename: 'AcceptInvitePayload';
    role: TRole | null;
    invite: {
      __typename: 'Invite';
      uuid: string;
      virtualLabUuid: string;
      projectUuid: string | null;
      status: TInviteStatus;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TInviteLabFirstProjectQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TInviteLabFirstProjectQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    projects: {
      __typename: 'ProjectPage';
      items: Array<{ __typename: 'Project'; uuid: string }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
};

export type TProjectReportMembersQueryVariables = Exact<{
  projectUuid: string;
}>;

export type TProjectReportMembersQuery = {
  project: {
    __typename: 'Project';
    uuid: string;
    members: {
      __typename: 'MemberPage';
      items: Array<{
        __typename: 'Member';
        userId: string;
        firstName: string | null;
        lastName: string | null;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
};

export type TTeamMemberFragment = {
  __typename: 'Member';
  userId: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  role: TRole;
};

export type TTeamInviteFragment = {
  __typename: 'Invite';
  uuid: string;
  email: string;
  role: TRole;
  inviteeUserId: string | null;
};

export type TProjectTeamQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
}>;

export type TProjectTeamQuery = {
  project: {
    __typename: 'Project';
    uuid: string;
    ownerId: string;
    members: {
      __typename: 'MemberPage';
      items: Array<{
        __typename: 'Member';
        userId: string;
        username: string;
        email: string | null;
        firstName: string | null;
        lastName: string | null;
        role: TRole;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
    invites: {
      __typename: 'InvitePage';
      items: Array<{
        __typename: 'Invite';
        uuid: string;
        email: string;
        role: TRole;
        inviteeUserId: string | null;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    ownerId: string;
    members: {
      __typename: 'MemberPage';
      items: Array<{
        __typename: 'Member';
        userId: string;
        username: string;
        email: string | null;
        firstName: string | null;
        lastName: string | null;
        role: TRole;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
};

export type TInviteMemberMutationVariables = Exact<{
  input: TInviteMemberInput;
}>;

export type TInviteMemberMutation = {
  inviteMember: {
    __typename: 'InviteMemberPayload';
    invite: {
      __typename: 'Invite';
      uuid: string;
      email: string;
      role: TRole;
      inviteeUserId: string | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TCancelInviteMutationVariables = Exact<{
  input: TCancelInviteInput;
}>;

export type TCancelInviteMutation = {
  cancelInvite: {
    __typename: 'CancelInvitePayload';
    invite: { __typename: 'Invite'; uuid: string; status: TInviteStatus } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TChangeMemberRoleMutationVariables = Exact<{
  input: TChangeMemberRoleInput;
}>;

export type TChangeMemberRoleMutation = {
  changeMemberRole: {
    __typename: 'ChangeMemberRolePayload';
    member: {
      __typename: 'Member';
      userId: string;
      username: string;
      email: string | null;
      firstName: string | null;
      lastName: string | null;
      role: TRole;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TRemoveMemberMutationVariables = Exact<{
  input: TRemoveMemberInput;
}>;

export type TRemoveMemberMutation = {
  removeMember: {
    __typename: 'RemoveMemberPayload';
    removed: boolean;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TLabTeamQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TLabTeamQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    ownerId: string;
    members: {
      __typename: 'MemberPage';
      items: Array<{
        __typename: 'Member';
        userId: string;
        username: string;
        email: string | null;
        firstName: string | null;
        lastName: string | null;
        role: TRole;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
    invites: {
      __typename: 'InvitePage';
      items: Array<{
        __typename: 'Invite';
        uuid: string;
        email: string;
        role: TRole;
        inviteeUserId: string | null;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
};

export type TEntityRedirectWorkspaceQueryVariables = Exact<{ [key: string]: never }>;

export type TEntityRedirectWorkspaceQuery = {
  viewer: {
    __typename: 'Viewer';
    recentWorkspace: {
      __typename: 'RecentWorkspace';
      virtualLabUuid: string;
      projectUuid: string;
    } | null;
    ownedVirtualLab: {
      __typename: 'VirtualLab';
      uuid: string;
      projects: {
        __typename: 'ProjectPage';
        items: Array<{ __typename: 'Project'; uuid: string }>;
        pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
      };
    } | null;
  };
};

export type TViewerHierarchyPreferenceQueryVariables = Exact<{ [key: string]: never }>;

export type TViewerHierarchyPreferenceQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    preferences: {
      __typename: 'Preferences';
      workspaceHierarchySpecies: {
        __typename: 'WorkspaceHierarchySpecies';
        hierarchyId: string | null;
        speciesName: string | null;
        brainRegionId: string | null;
        brainRegionName: string | null;
        speciesSelectionMode: TSpeciesSelectionMode;
      } | null;
    };
  };
};

export type TUpdateHierarchyPreferenceMutationVariables = Exact<{
  input: TUpdatePreferencesInput;
}>;

export type TUpdateHierarchyPreferenceMutation = {
  updatePreferences: {
    __typename: 'UpdatePreferencesPayload';
    preferences: {
      __typename: 'Preferences';
      workspaceHierarchySpecies: {
        __typename: 'WorkspaceHierarchySpecies';
        hierarchyId: string | null;
        speciesName: string | null;
        brainRegionId: string | null;
        brainRegionName: string | null;
        speciesSelectionMode: TSpeciesSelectionMode;
      } | null;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TSharedLinkRecentWorkspaceQueryVariables = Exact<{ [key: string]: never }>;

export type TSharedLinkRecentWorkspaceQuery = {
  viewer: {
    __typename: 'Viewer';
    recentWorkspace: {
      __typename: 'RecentWorkspace';
      virtualLabUuid: string;
      projectUuid: string;
    } | null;
  };
};

export type TSharedLinkProjectQueryVariables = Exact<{
  projectUuid: string;
}>;

export type TSharedLinkProjectQuery = {
  project: { __typename: 'Project'; uuid: string; virtualLabUuid: string } | null;
};

export type TViewerOnboardingQueryVariables = Exact<{ [key: string]: never }>;

export type TViewerOnboardingQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    onboarding: Array<{
      __typename: 'OnboardingStatus';
      feature: TOnboardingFeature;
      completed: boolean;
      dismissed: boolean;
    }>;
  };
};

export type TSetOnboardingStatusMutationVariables = Exact<{
  input: TSetOnboardingStatusInput;
}>;

export type TSetOnboardingStatusMutation = {
  setOnboardingStatus: {
    __typename: 'SetOnboardingStatusPayload';
    onboarding: Array<{
      __typename: 'OnboardingStatus';
      feature: TOnboardingFeature;
      completed: boolean;
      dismissed: boolean;
    }>;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TWorkspaceMembershipQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
  withProject: boolean;
}>;

export type TWorkspaceMembershipQuery = {
  viewer: { __typename: 'Viewer'; uuid: string };
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    ownerId: string;
    viewerRole: TRole;
    course: {
      __typename: 'Course';
      uuid: string;
      status: TCourseStatus;
      startDate: string;
      endDate: string;
      lastDropDate: string;
      creditsPerSeat: number;
    } | null;
  } | null;
  project?: { __typename: 'Project'; uuid: string; viewerRole: TRole } | null;
};

export type TViewerMembershipsFragment = {
  __typename: 'UserMemberships';
  groups: Array<string>;
  virtualLabs: Array<{ __typename: 'UserLabMembership'; virtualLabUuid: string; role: TRole }>;
  projects: Array<{
    __typename: 'UserProjectMembership';
    projectUuid: string;
    virtualLabUuid: string | null;
    role: TRole;
  }>;
};

export type TViewerMembershipsQueryVariables = Exact<{ [key: string]: never }>;

export type TViewerMembershipsQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    memberships: {
      __typename: 'UserMemberships';
      groups: Array<string>;
      virtualLabs: Array<{ __typename: 'UserLabMembership'; virtualLabUuid: string; role: TRole }>;
      projects: Array<{
        __typename: 'UserProjectMembership';
        projectUuid: string;
        virtualLabUuid: string | null;
        role: TRole;
      }>;
    };
  };
};

export type TResolveWorkspaceQueryVariables = Exact<{ [key: string]: never }>;

export type TResolveWorkspaceQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    profile: {
      __typename: 'Profile';
      uuid: string;
      username: string;
      email: string | null;
      firstName: string | null;
      lastName: string | null;
      country: string | null;
    } | null;
    ownedVirtualLab: {
      __typename: 'VirtualLab';
      uuid: string;
      name: string;
      projects: {
        __typename: 'ProjectPage';
        items: Array<{ __typename: 'Project'; uuid: string; name: string }>;
        pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
      };
    } | null;
    recentWorkspace: {
      __typename: 'RecentWorkspace';
      virtualLabUuid: string;
      projectUuid: string;
    } | null;
  };
};

export type TSetRecentWorkspaceMutationVariables = Exact<{
  input: TSetRecentWorkspaceInput;
}>;

export type TSetRecentWorkspaceMutation = {
  setRecentWorkspace: {
    __typename: 'SetRecentWorkspacePayload';
    recentWorkspace: {
      __typename: 'RecentWorkspace';
      virtualLabUuid: string;
      projectUuid: string;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TNotebookLabQueryVariables = Exact<{
  uuid: string;
}>;

export type TNotebookLabQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    computeCell: string;
    course: { __typename: 'Course'; uuid: string; templateProjectUuid: string } | null;
  } | null;
};

export type TUpdateVirtualLabNameMutationVariables = Exact<{
  input: TUpdateVirtualLabInput;
}>;

export type TUpdateVirtualLabNameMutation = {
  updateVirtualLab: {
    __typename: 'UpdateVirtualLabPayload';
    virtualLab: { __typename: 'VirtualLab'; uuid: string; name: string } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TVirtualLabNameAvailableQueryVariables = Exact<{
  name: string;
}>;

export type TVirtualLabNameAvailableQuery = { virtualLabNameAvailable: boolean };

export type TFeedbackWorkspaceQueryVariables = Exact<{
  virtualLabUuid: string;
  projectUuid: string;
  withProject: boolean;
}>;

export type TFeedbackWorkspaceQuery = {
  virtualLab: { __typename: 'VirtualLab'; uuid: string; name: string } | null;
  project?: { __typename: 'Project'; uuid: string; name: string } | null;
};

export type TQuickAccessLabQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TQuickAccessLabQuery = {
  virtualLab: { __typename: 'VirtualLab'; uuid: string; computeCell: string } | null;
};

export type TLabOverviewQueryVariables = Exact<{
  uuid: string;
}>;

export type TLabOverviewQuery = {
  virtualLab: { __typename: 'VirtualLab'; uuid: string; name: string } | null;
};

export type TSpaceManagerLabNameQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TSpaceManagerLabNameQuery = {
  virtualLab: { __typename: 'VirtualLab'; uuid: string; name: string } | null;
};

export type TSpaceSwitcherLabFragment = {
  __typename: 'VirtualLab';
  uuid: string;
  name: string;
  viewerRole: TRole;
  course: {
    __typename: 'Course';
    uuid: string;
    startDate: string;
    templateProjectUuid: string;
  } | null;
};

export type TSpaceSwitcherQueryVariables = Exact<{ [key: string]: never }>;

export type TSpaceSwitcherQuery = {
  viewer: {
    __typename: 'Viewer';
    uuid: string;
    profile: {
      __typename: 'Profile';
      uuid: string;
      username: string;
      email: string | null;
      firstName: string | null;
      lastName: string | null;
    } | null;
    ownedVirtualLab: { __typename: 'VirtualLab'; uuid: string } | null;
  };
  virtualLabs: {
    __typename: 'VirtualLabPage';
    items: Array<{
      __typename: 'VirtualLab';
      uuid: string;
      name: string;
      viewerRole: TRole;
      course: {
        __typename: 'Course';
        uuid: string;
        startDate: string;
        templateProjectUuid: string;
      } | null;
    }>;
    pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
  };
};

export type TSpaceSwitcherLabProjectsQueryVariables = Exact<{
  virtualLabUuid: string;
  sort: TProjectSort;
  offset: number;
  limit: number;
}>;

export type TSpaceSwitcherLabProjectsQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    projects: {
      __typename: 'ProjectPage';
      items: Array<{
        __typename: 'Project';
        uuid: string;
        name: string;
        updatedAt: string;
        viewerRole: TRole;
      }>;
      pageInfo: { __typename: 'PageInfo'; hasNextPage: boolean };
    };
  } | null;
};

export type TTopMenuLabQueryVariables = Exact<{
  virtualLabUuid: string;
}>;

export type TTopMenuLabQuery = {
  virtualLab: {
    __typename: 'VirtualLab';
    uuid: string;
    viewerRole: TRole;
    course: { __typename: 'Course'; uuid: string; templateProjectUuid: string } | null;
  } | null;
};

export type TBootstrapRunFieldsFragment = {
  __typename: 'WorkspaceBootstrap';
  runId: string;
  status: TBootstrapRunStatus;
  steps: Array<{
    __typename: 'BootstrapStepEvent';
    step: TBootstrapStep;
    status: TBootstrapStepStatus;
    progress: number;
    message: string;
    errorCode: string | null;
    data: {
      __typename: 'BootstrapData';
      virtualLabUuid: string | null;
      virtualLabName: string | null;
      projectUuid: string | null;
      projectName: string | null;
    };
  }>;
};

export type TBootstrapWorkspaceMutationVariables = Exact<{
  input: TBootstrapWorkspaceInput;
}>;

export type TBootstrapWorkspaceMutation = {
  bootstrapWorkspace: {
    __typename: 'BootstrapWorkspacePayload';
    bootstrap: {
      __typename: 'WorkspaceBootstrap';
      runId: string;
      status: TBootstrapRunStatus;
      steps: Array<{
        __typename: 'BootstrapStepEvent';
        step: TBootstrapStep;
        status: TBootstrapStepStatus;
        progress: number;
        message: string;
        errorCode: string | null;
        data: {
          __typename: 'BootstrapData';
          virtualLabUuid: string | null;
          virtualLabName: string | null;
          projectUuid: string | null;
          projectName: string | null;
        };
      }>;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TResumeWorkspaceBootstrapMutationVariables = Exact<{
  input: TResumeWorkspaceBootstrapInput;
}>;

export type TResumeWorkspaceBootstrapMutation = {
  resumeWorkspaceBootstrap: {
    __typename: 'BootstrapWorkspacePayload';
    bootstrap: {
      __typename: 'WorkspaceBootstrap';
      runId: string;
      status: TBootstrapRunStatus;
      steps: Array<{
        __typename: 'BootstrapStepEvent';
        step: TBootstrapStep;
        status: TBootstrapStepStatus;
        progress: number;
        message: string;
        errorCode: string | null;
        data: {
          __typename: 'BootstrapData';
          virtualLabUuid: string | null;
          virtualLabName: string | null;
          projectUuid: string | null;
          projectName: string | null;
        };
      }>;
    } | null;
    errors: Array<
      | {
          __typename: 'BasicUserError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
      | {
          __typename: 'LimitExceededError';
          code: TErrorCode;
          message: string;
          path: Array<string> | null;
        }
    >;
  };
};

export type TWorkspaceBootstrapRunQueryVariables = Exact<{
  runId: string;
}>;

export type TWorkspaceBootstrapRunQuery = {
  workspaceBootstrap: {
    __typename: 'WorkspaceBootstrap';
    runId: string;
    status: TBootstrapRunStatus;
    steps: Array<{
      __typename: 'BootstrapStepEvent';
      step: TBootstrapStep;
      status: TBootstrapStepStatus;
      progress: number;
      message: string;
      errorCode: string | null;
      data: {
        __typename: 'BootstrapData';
        virtualLabUuid: string | null;
        virtualLabName: string | null;
        projectUuid: string | null;
        projectName: string | null;
      };
    }>;
  } | null;
};

export const ProfileFormFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProfileForm' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Profile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'username' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'country' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'address' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'street' } },
                { kind: 'Field', name: { kind: 'Name', value: 'postalCode' } },
                { kind: 'Field', name: { kind: 'Name', value: 'locality' } },
                { kind: 'Field', name: { kind: 'Name', value: 'region' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProfileFormFragment, unknown>;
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
} as unknown as DocumentNode<TUserErrorFieldsFragment, unknown>;
export const TeamMemberFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'TeamMember' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Member' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'username' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TTeamMemberFragment, unknown>;
export const TeamInviteFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'TeamInvite' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Invite' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'inviteeUserId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TTeamInviteFragment, unknown>;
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
} as unknown as DocumentNode<TViewerMembershipsFragment, unknown>;
export const SpaceSwitcherLabFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpaceSwitcherLab' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'VirtualLab' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'viewerRole' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'course' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'startDate' } },
                { kind: 'Field', name: { kind: 'Name', value: 'templateProjectUuid' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TSpaceSwitcherLabFragment, unknown>;
export const BootstrapRunFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BootstrapRunFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'WorkspaceBootstrap' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'runId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'steps' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'step' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'progress' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'errorCode' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectName' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TBootstrapRunFieldsFragment, unknown>;
export const CancelSubscriptionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CancelSubscription' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CancelSubscriptionInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'cancelSubscription' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'subscription' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'tierCode' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'cancelAtPeriodEnd' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'currentPeriodEnd' } },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'processing' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TCancelSubscriptionMutation, TCancelSubscriptionMutationVariables>;
export const CreditConversionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'CreditConversion' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'credits' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'currency' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'creditConversion' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'credits' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'credits' } },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'currency' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'currency' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'credits' } },
                { kind: 'Field', name: { kind: 'Name', value: 'currency' } },
                { kind: 'Field', name: { kind: 'Name', value: 'discountPct' } },
                { kind: 'Field', name: { kind: 'Name', value: 'subtotalMinor' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TCreditConversionQuery, TCreditConversionQueryVariables>;
export const CreateBillingQuoteDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateBillingQuote' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreateBillingQuoteInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createBillingQuote' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'quote' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'subtotalMinor' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'taxMinor' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'totalMinor' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'currency' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'taxCountry' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TCreateBillingQuoteMutation, TCreateBillingQuoteMutationVariables>;
export const PurchaseCreditsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'PurchaseCredits' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'PurchaseCreditsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'purchaseCredits' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'purchase' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'clientSecret' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TPurchaseCreditsMutation, TPurchaseCreditsMutationVariables>;
export const CreateSubscriptionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateSubscription' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreateSubscriptionInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createSubscription' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'subscription' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'tierCode' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'cancelAtPeriodEnd' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'currentPeriodEnd' } },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'processing' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TCreateSubscriptionMutation, TCreateSubscriptionMutationVariables>;
export const SubscriptionTiersDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SubscriptionTiers' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tiers' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'code' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sanityId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'prices' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'interval' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'currency' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'amountMinor' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'discountMinor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TSubscriptionTiersQuery, TSubscriptionTiersQueryVariables>;
export const CreateSetupIntentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateSetupIntent' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreateSetupIntentInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createSetupIntent' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'setupIntent' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'clientSecret' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TCreateSetupIntentMutation, TCreateSetupIntentMutationVariables>;
export const ActiveSubscriptionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ActiveSubscription' },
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
                  name: { kind: 'Name', value: 'activeSubscription' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'tierCode' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'cancelAtPeriodEnd' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'currentPeriodEnd' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TActiveSubscriptionQuery, TActiveSubscriptionQueryVariables>;
export const SubscriptionInvoicesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SubscriptionInvoices' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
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
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'payments' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'kind' },
                      value: { kind: 'EnumValue', value: 'SUBSCRIPTION' },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'offset' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'currency' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'amountPaidMinor' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'cardBrand' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'cardLast4' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'invoicePdfUrl' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'receiptUrl' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'periodStart' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'periodEnd' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TSubscriptionInvoicesQuery, TSubscriptionInvoicesQueryVariables>;
export const LabPurchasesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'LabPurchases' },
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
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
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
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'payments' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'virtualLabUuid' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'kind' },
                      value: { kind: 'EnumValue', value: 'STANDALONE' },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'offset' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'currency' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'creditsPurchased' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'amountPaidMinor' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'amountSubtotalMinor' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'amountTaxMinor' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'amountTotalMinor' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'receiptUrl' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'invoicePdfUrl' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'paidAt' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TLabPurchasesQuery, TLabPurchasesQueryVariables>;
export const ClaimEnrolmentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ClaimEnrolment' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ClaimEnrolmentInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'claimEnrolment' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'enrolment' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'courseUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TClaimEnrolmentMutation, TClaimEnrolmentMutationVariables>;
export const ClaimedEnrolmentCourseDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ClaimedEnrolmentCourse' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'virtualLab' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'course' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'startDate' } },
                          ],
                        },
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
  ],
} as unknown as DocumentNode<TClaimedEnrolmentCourseQuery, TClaimedEnrolmentCourseQueryVariables>;
export const CourseNotStartedDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'CourseNotStarted' },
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
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'course' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'startDate' } },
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TCourseNotStartedQuery, TCourseNotStartedQueryVariables>;
export const CourseManagementDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'CourseManagement' },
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
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'seatOffset' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
          defaultValue: { kind: 'IntValue', value: '0' },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'seatLimit' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
          defaultValue: { kind: 'IntValue', value: '100' },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'enrolmentOffset' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
          defaultValue: { kind: 'IntValue', value: '0' },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'enrolmentLimit' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
          defaultValue: { kind: 'IntValue', value: '100' },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'course' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'templateProjectUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'startDate' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endDate' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastDropDate' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'creditsPerSeat' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'seats' },
                        arguments: [
                          {
                            kind: 'Argument',
                            name: { kind: 'Name', value: 'offset' },
                            value: {
                              kind: 'Variable',
                              name: { kind: 'Name', value: 'seatOffset' },
                            },
                          },
                          {
                            kind: 'Argument',
                            name: { kind: 'Name', value: 'limit' },
                            value: { kind: 'Variable', name: { kind: 'Name', value: 'seatLimit' } },
                          },
                        ],
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'items' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'enrolmentUuid' } },
                                  {
                                    kind: 'Field',
                                    name: { kind: 'Name', value: 'previouslyDropped' },
                                  },
                                ],
                              },
                            },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'pageInfo' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                                ],
                              },
                            },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'enrolments' },
                        arguments: [
                          {
                            kind: 'Argument',
                            name: { kind: 'Name', value: 'offset' },
                            value: {
                              kind: 'Variable',
                              name: { kind: 'Name', value: 'enrolmentOffset' },
                            },
                          },
                          {
                            kind: 'Argument',
                            name: { kind: 'Name', value: 'limit' },
                            value: {
                              kind: 'Variable',
                              name: { kind: 'Name', value: 'enrolmentLimit' },
                            },
                          },
                        ],
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'items' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'seatUuid' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'contactEmail' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'studentId' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'claimedBy' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'isDropped' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'activatedAt' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                                ],
                              },
                            },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'pageInfo' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                                ],
                              },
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
        ],
      },
    },
  ],
} as unknown as DocumentNode<TCourseManagementQuery, TCourseManagementQueryVariables>;
export const ProjectShellCourseDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectShellCourse' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'course' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'startDate' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProjectShellCourseQuery, TProjectShellCourseQueryVariables>;
export const ActivateEnrolmentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ActivateEnrolment' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ActivateEnrolmentInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'activateEnrolment' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'enrolment' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'activatedAt' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TActivateEnrolmentMutation, TActivateEnrolmentMutationVariables>;
export const CourseStudentProjectsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'CourseStudentProjects' },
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
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'course' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'enrolments' },
                        arguments: [
                          {
                            kind: 'Argument',
                            name: { kind: 'Name', value: 'offset' },
                            value: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
                          },
                          {
                            kind: 'Argument',
                            name: { kind: 'Name', value: 'limit' },
                            value: { kind: 'IntValue', value: '100' },
                          },
                        ],
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'items' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                                ],
                              },
                            },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'pageInfo' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                                ],
                              },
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
        ],
      },
    },
  ],
} as unknown as DocumentNode<TCourseStudentProjectsQuery, TCourseStudentProjectsQueryVariables>;
export const AssignSeatsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AssignSeats' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AssignSeatsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'assignSeats' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'assignments' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'studentId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'state' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'enrolment' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'error' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [{ kind: 'Field', name: { kind: 'Name', value: 'message' } }],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TAssignSeatsMutation, TAssignSeatsMutationVariables>;
export const DropSeatsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DropSeats' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'DropSeatsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'dropSeats' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'seats' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'seatUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'state' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TDropSeatsMutation, TDropSeatsMutationVariables>;
export const ProjectBalanceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectBalance' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'balance' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'balance' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProjectBalanceQuery, TProjectBalanceQueryVariables>;
export const ProjectUsageReportsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectUsageReports' },
      variableDefinitions: [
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
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'usageReports' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'offset' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'jobId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'subtype' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'amount' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProjectUsageReportsQuery, TProjectUsageReportsQueryVariables>;
export const CreditsDistributionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'CreditsDistribution' },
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
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'projects' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'offset' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'balance' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'balance' } },
                                ],
                              },
                            },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TCreditsDistributionQuery, TCreditsDistributionQueryVariables>;
export const TransferCreditsLabDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'TransferCreditsLab' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'balance' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'balance' } }],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'projects' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'IntValue', value: '100' },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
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
  ],
} as unknown as DocumentNode<TTransferCreditsLabQuery, TTransferCreditsLabQueryVariables>;
export const AssignProjectBudgetDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AssignProjectBudget' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MoveProjectBudgetInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'assignProjectBudget' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'project' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'balance' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [{ kind: 'Field', name: { kind: 'Name', value: 'balance' } }],
                        },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'processing' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TAssignProjectBudgetMutation, TAssignProjectBudgetMutationVariables>;
export const ReverseProjectBudgetDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ReverseProjectBudget' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MoveProjectBudgetInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reverseProjectBudget' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'project' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'balance' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [{ kind: 'Field', name: { kind: 'Name', value: 'balance' } }],
                        },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'processing' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TReverseProjectBudgetMutation, TReverseProjectBudgetMutationVariables>;
export const RedeemPromotionCodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RedeemPromotionCode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RedeemPromotionCodeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'redeemPromotionCode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'redemption' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'credits' } },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'processing' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TRedeemPromotionCodeMutation, TRedeemPromotionCodeMutationVariables>;
export const VirtualLabBalanceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'VirtualLabBalance' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'balance' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'balance' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TVirtualLabBalanceQuery, TVirtualLabBalanceQueryVariables>;
export const OwnedVirtualLabEmailDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'OwnedVirtualLabEmail' },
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
                  name: { kind: 'Name', value: 'ownedVirtualLab' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'referenceEmailVerifiedAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TOwnedVirtualLabEmailQuery, TOwnedVirtualLabEmailQueryVariables>;
export const EmailVerificationStateDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'EmailVerificationState' },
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
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'email' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'emailVerificationState' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'virtualLabUuid' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'email' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'email' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'request' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'remainingSeconds' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'verify' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'remainingSeconds' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'remainingAttempts' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TEmailVerificationStateQuery, TEmailVerificationStateQueryVariables>;
export const RequestEmailVerificationCodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RequestEmailVerificationCode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'RequestEmailVerificationCodeInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'requestEmailVerificationCode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<
  TRequestEmailVerificationCodeMutation,
  TRequestEmailVerificationCodeMutationVariables
>;
export const ConfirmEmailVerificationDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ConfirmEmailVerification' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'ConfirmEmailVerificationInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'confirmEmailVerification' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<
  TConfirmEmailVerificationMutation,
  TConfirmEmailVerificationMutationVariables
>;
export const LabEmailVerificationDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'LabEmailVerification' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                { kind: 'Field', name: { kind: 'Name', value: 'referenceEmailVerifiedAt' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TLabEmailVerificationQuery, TLabEmailVerificationQueryVariables>;
export const BillingAddressDefaultsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'BillingAddressDefaults' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'countries' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'code' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'viewer' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'country' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'address' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'street' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'postalCode' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'locality' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'region' } },
                          ],
                        },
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
  ],
} as unknown as DocumentNode<TBillingAddressDefaultsQuery, TBillingAddressDefaultsQueryVariables>;
export const ProfileHeaderDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProfileHeader' },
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
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'username' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProfileHeaderQuery, TProfileHeaderQueryVariables>;
export const CountriesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'Countries' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'countries' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'code' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TCountriesQuery, TCountriesQueryVariables>;
export const EmailAvailableDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'EmailAvailable' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'email' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'emailAvailable' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'email' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'email' } },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TEmailAvailableQuery, TEmailAvailableQueryVariables>;
export const UpdateProfileDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateProfile' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateProfileInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateProfile' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ProfileForm' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
      name: { kind: 'Name', value: 'ProfileForm' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Profile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'username' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'country' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'address' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'street' } },
                { kind: 'Field', name: { kind: 'Name', value: 'postalCode' } },
                { kind: 'Field', name: { kind: 'Name', value: 'locality' } },
                { kind: 'Field', name: { kind: 'Name', value: 'region' } },
              ],
            },
          },
        ],
      },
    },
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
} as unknown as DocumentNode<TUpdateProfileMutation, TUpdateProfileMutationVariables>;
export const UserProfileDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'UserProfile' },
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
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ProfileForm' } },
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
      name: { kind: 'Name', value: 'ProfileForm' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Profile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'username' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'country' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'address' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'street' } },
                { kind: 'Field', name: { kind: 'Name', value: 'postalCode' } },
                { kind: 'Field', name: { kind: 'Name', value: 'locality' } },
                { kind: 'Field', name: { kind: 'Name', value: 'region' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TUserProfileQuery, TUserProfileQueryVariables>;
export const ProjectShellDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectShell' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'description' } },
                { kind: 'Field', name: { kind: 'Name', value: 'viewerRole' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProjectShellQuery, TProjectShellQueryVariables>;
export const GradingLaunchDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'GradingLaunch' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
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
              selections: [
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
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'projects' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'name' } },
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
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'computeCell' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'course' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'templateProjectUuid' } },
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
} as unknown as DocumentNode<TGradingLaunchQuery, TGradingLaunchQueryVariables>;
export const ProjectNameDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectName' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProjectNameQuery, TProjectNameQueryVariables>;
export const ProjectNameAvailableDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectNameAvailable' },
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
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'name' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'projectNameAvailable' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'virtualLabUuid' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'name' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'name' } },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProjectNameAvailableQuery, TProjectNameAvailableQueryVariables>;
export const UpdateProjectNameDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateProjectName' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateProjectInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateProject' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'project' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TUpdateProjectNameMutation, TUpdateProjectNameMutationVariables>;
export const UpdateProjectDetailsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateProjectDetails' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateProjectInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateProject' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'project' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'description' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TUpdateProjectDetailsMutation, TUpdateProjectDetailsMutationVariables>;
export const AdminVirtualLabsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminVirtualLabs' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'virtualLabs' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'filter' },
                value: {
                  kind: 'ObjectValue',
                  fields: [
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'role' },
                      value: { kind: 'EnumValue', value: 'ADMIN' },
                    },
                  ],
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'sort' },
                value: {
                  kind: 'ObjectValue',
                  fields: [
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'orderBy' },
                      value: { kind: 'EnumValue', value: 'OWNER' },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'direction' },
                      value: { kind: 'EnumValue', value: 'DESC' },
                    },
                  ],
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'limit' },
                value: { kind: 'IntValue', value: '100' },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'items' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TAdminVirtualLabsQuery, TAdminVirtualLabsQueryVariables>;
export const CreateProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateProject' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreateProjectInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createProject' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'project' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TCreateProjectMutation, TCreateProjectMutationVariables>;
export const SpaceManagerProjectOverviewDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SpaceManagerProjectOverview' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'description' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'virtualLab' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  TSpaceManagerProjectOverviewQuery,
  TSpaceManagerProjectOverviewQueryVariables
>;
export const LowCreditsLabAdminsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'LowCreditsLabAdmins' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'members' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'role' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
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
  ],
} as unknown as DocumentNode<TLowCreditsLabAdminsQuery, TLowCreditsLabAdminsQueryVariables>;
export const InvitePageDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'InvitePage' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'token' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'inviteByToken' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'token' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'token' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TInvitePageQuery, TInvitePageQueryVariables>;
export const AcceptInviteDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AcceptInvite' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AcceptInviteInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'acceptInvite' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'invite' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TAcceptInviteMutation, TAcceptInviteMutationVariables>;
export const InviteLabFirstProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'InviteLabFirstProject' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'projects' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'IntValue', value: '1' },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [{ kind: 'Field', name: { kind: 'Name', value: 'uuid' } }],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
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
  ],
} as unknown as DocumentNode<TInviteLabFirstProjectQuery, TInviteLabFirstProjectQueryVariables>;
export const ProjectReportMembersDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectReportMembers' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'members' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'IntValue', value: '100' },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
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
  ],
} as unknown as DocumentNode<TProjectReportMembersQuery, TProjectReportMembersQueryVariables>;
export const ProjectTeamDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectTeam' },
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
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'ownerId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'members' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'IntValue', value: '100' },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'TeamMember' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'invites' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'IntValue', value: '100' },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'TeamInvite' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'members' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'IntValue', value: '100' },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'TeamMember' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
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
      name: { kind: 'Name', value: 'TeamMember' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Member' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'username' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'TeamInvite' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Invite' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'inviteeUserId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TProjectTeamQuery, TProjectTeamQueryVariables>;
export const InviteMemberDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'InviteMember' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'InviteMemberInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'inviteMember' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'invite' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'TeamInvite' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
      name: { kind: 'Name', value: 'TeamInvite' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Invite' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'inviteeUserId' } },
        ],
      },
    },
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
} as unknown as DocumentNode<TInviteMemberMutation, TInviteMemberMutationVariables>;
export const CancelInviteDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CancelInvite' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CancelInviteInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'cancelInvite' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'invite' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TCancelInviteMutation, TCancelInviteMutationVariables>;
export const ChangeMemberRoleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ChangeMemberRole' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ChangeMemberRoleInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'changeMemberRole' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'member' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'TeamMember' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
      name: { kind: 'Name', value: 'TeamMember' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Member' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'username' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
        ],
      },
    },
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
} as unknown as DocumentNode<TChangeMemberRoleMutation, TChangeMemberRoleMutationVariables>;
export const RemoveMemberDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RemoveMember' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RemoveMemberInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'removeMember' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'removed' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TRemoveMemberMutation, TRemoveMemberMutationVariables>;
export const LabTeamDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'LabTeam' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'members' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'IntValue', value: '100' },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'TeamMember' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'invites' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'IntValue', value: '100' },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'TeamInvite' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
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
      name: { kind: 'Name', value: 'TeamMember' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Member' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'username' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'TeamInvite' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Invite' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'inviteeUserId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TLabTeamQuery, TLabTeamQueryVariables>;
export const EntityRedirectWorkspaceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'EntityRedirectWorkspace' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'viewer' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'recentWorkspace' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'ownedVirtualLab' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'projects' },
                        arguments: [
                          {
                            kind: 'Argument',
                            name: { kind: 'Name', value: 'limit' },
                            value: { kind: 'IntValue', value: '1' },
                          },
                        ],
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'items' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                                ],
                              },
                            },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'pageInfo' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                                ],
                              },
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
        ],
      },
    },
  ],
} as unknown as DocumentNode<TEntityRedirectWorkspaceQuery, TEntityRedirectWorkspaceQueryVariables>;
export const ViewerHierarchyPreferenceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ViewerHierarchyPreference' },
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
                  name: { kind: 'Name', value: 'preferences' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'workspaceHierarchySpecies' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hierarchyId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'speciesName' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'brainRegionId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'brainRegionName' } },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'speciesSelectionMode' },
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
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  TViewerHierarchyPreferenceQuery,
  TViewerHierarchyPreferenceQueryVariables
>;
export const UpdateHierarchyPreferenceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateHierarchyPreference' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdatePreferencesInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updatePreferences' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'preferences' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'workspaceHierarchySpecies' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hierarchyId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'speciesName' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'brainRegionId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'brainRegionName' } },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'speciesSelectionMode' },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<
  TUpdateHierarchyPreferenceMutation,
  TUpdateHierarchyPreferenceMutationVariables
>;
export const SharedLinkRecentWorkspaceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SharedLinkRecentWorkspace' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'viewer' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'recentWorkspace' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  TSharedLinkRecentWorkspaceQuery,
  TSharedLinkRecentWorkspaceQueryVariables
>;
export const SharedLinkProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SharedLinkProject' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'projectUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TSharedLinkProjectQuery, TSharedLinkProjectQueryVariables>;
export const ViewerOnboardingDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ViewerOnboarding' },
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
                  name: { kind: 'Name', value: 'onboarding' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'feature' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'completed' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'dismissed' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TViewerOnboardingQuery, TViewerOnboardingQueryVariables>;
export const SetOnboardingStatusDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SetOnboardingStatus' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SetOnboardingStatusInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'setOnboardingStatus' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'onboarding' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'feature' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'completed' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'dismissed' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TSetOnboardingStatusMutation, TSetOnboardingStatusMutationVariables>;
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
} as unknown as DocumentNode<TWorkspaceMembershipQuery, TWorkspaceMembershipQueryVariables>;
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
} as unknown as DocumentNode<TViewerMembershipsQuery, TViewerMembershipsQueryVariables>;
export const ResolveWorkspaceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ResolveWorkspace' },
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
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'username' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'country' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'ownedVirtualLab' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'projects' },
                        arguments: [
                          {
                            kind: 'Argument',
                            name: { kind: 'Name', value: 'limit' },
                            value: { kind: 'IntValue', value: '1' },
                          },
                        ],
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'items' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                                ],
                              },
                            },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'pageInfo' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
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
                  kind: 'Field',
                  name: { kind: 'Name', value: 'recentWorkspace' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TResolveWorkspaceQuery, TResolveWorkspaceQueryVariables>;
export const SetRecentWorkspaceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SetRecentWorkspace' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SetRecentWorkspaceInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'setRecentWorkspace' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'recentWorkspace' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TSetRecentWorkspaceMutation, TSetRecentWorkspaceMutationVariables>;
export const NotebookLabDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'NotebookLab' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'uuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'virtualLab' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'uuid' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'uuid' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'computeCell' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'course' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'templateProjectUuid' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TNotebookLabQuery, TNotebookLabQueryVariables>;
export const UpdateVirtualLabNameDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateVirtualLabName' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateVirtualLabInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateVirtualLab' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'virtualLab' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
} as unknown as DocumentNode<TUpdateVirtualLabNameMutation, TUpdateVirtualLabNameMutationVariables>;
export const VirtualLabNameAvailableDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'VirtualLabNameAvailable' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'name' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'virtualLabNameAvailable' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'name' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'name' } },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TVirtualLabNameAvailableQuery, TVirtualLabNameAvailableQueryVariables>;
export const FeedbackWorkspaceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'FeedbackWorkspace' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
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
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TFeedbackWorkspaceQuery, TFeedbackWorkspaceQueryVariables>;
export const QuickAccessLabDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'QuickAccessLab' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                { kind: 'Field', name: { kind: 'Name', value: 'computeCell' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TQuickAccessLabQuery, TQuickAccessLabQueryVariables>;
export const LabOverviewDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'LabOverview' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'uuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'virtualLab' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'uuid' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'uuid' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TLabOverviewQuery, TLabOverviewQueryVariables>;
export const SpaceManagerLabNameDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SpaceManagerLabName' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TSpaceManagerLabNameQuery, TSpaceManagerLabNameQueryVariables>;
export const SpaceSwitcherDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SpaceSwitcher' },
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
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'username' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastName' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'ownedVirtualLab' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'uuid' } }],
                  },
                },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'virtualLabs' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'sort' },
                value: {
                  kind: 'ObjectValue',
                  fields: [
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'orderBy' },
                      value: { kind: 'EnumValue', value: 'OWNER' },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'direction' },
                      value: { kind: 'EnumValue', value: 'ASC' },
                    },
                  ],
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'limit' },
                value: { kind: 'IntValue', value: '100' },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'items' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpaceSwitcherLab' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } }],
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
      name: { kind: 'Name', value: 'SpaceSwitcherLab' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'VirtualLab' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'viewerRole' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'course' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                { kind: 'Field', name: { kind: 'Name', value: 'startDate' } },
                { kind: 'Field', name: { kind: 'Name', value: 'templateProjectUuid' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TSpaceSwitcherQuery, TSpaceSwitcherQueryVariables>;
export const SpaceSwitcherLabProjectsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SpaceSwitcherLabProjects' },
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
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'sort' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ProjectSort' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'projects' },
                  arguments: [
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'sort' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'sort' } },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'offset' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'offset' } },
                    },
                    {
                      kind: 'Argument',
                      name: { kind: 'Name', value: 'limit' },
                      value: { kind: 'Variable', name: { kind: 'Name', value: 'limit' } },
                    },
                  ],
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'items' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'viewerRole' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'pageInfo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                          ],
                        },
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
  ],
} as unknown as DocumentNode<
  TSpaceSwitcherLabProjectsQuery,
  TSpaceSwitcherLabProjectsQueryVariables
>;
export const TopMenuLabDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'TopMenuLab' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'virtualLabUuid' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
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
                { kind: 'Field', name: { kind: 'Name', value: 'viewerRole' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'course' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'templateProjectUuid' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TTopMenuLabQuery, TTopMenuLabQueryVariables>;
export const BootstrapWorkspaceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'BootstrapWorkspace' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'BootstrapWorkspaceInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'bootstrapWorkspace' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'bootstrap' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'BootstrapRunFields' },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
      name: { kind: 'Name', value: 'BootstrapRunFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'WorkspaceBootstrap' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'runId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'steps' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'step' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'progress' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'errorCode' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectName' } },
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
} as unknown as DocumentNode<TBootstrapWorkspaceMutation, TBootstrapWorkspaceMutationVariables>;
export const ResumeWorkspaceBootstrapDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ResumeWorkspaceBootstrap' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'ResumeWorkspaceBootstrapInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'resumeWorkspaceBootstrap' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'bootstrap' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'BootstrapRunFields' },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'errors' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'UserErrorFields' } },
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
      name: { kind: 'Name', value: 'BootstrapRunFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'WorkspaceBootstrap' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'runId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'steps' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'step' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'progress' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'errorCode' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectName' } },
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
} as unknown as DocumentNode<
  TResumeWorkspaceBootstrapMutation,
  TResumeWorkspaceBootstrapMutationVariables
>;
export const WorkspaceBootstrapRunDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'WorkspaceBootstrapRun' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'runId' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'workspaceBootstrap' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'runId' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'runId' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'FragmentSpread', name: { kind: 'Name', value: 'BootstrapRunFields' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BootstrapRunFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'WorkspaceBootstrap' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'runId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'steps' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'step' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'progress' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'errorCode' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'virtualLabName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectUuid' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'projectName' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TWorkspaceBootstrapRunQuery, TWorkspaceBootstrapRunQueryVariables>;
export const BillingFlow = {
  Standalone: 'STANDALONE',
  Subscription: 'SUBSCRIPTION',
} as const;

export const BillingInterval = {
  Month: 'MONTH',
  Year: 'YEAR',
} as const;

export const BootstrapRunStatus = {
  Completed: 'COMPLETED',
  Failed: 'FAILED',
  Pending: 'PENDING',
  Running: 'RUNNING',
  Waiting: 'WAITING',
} as const;

export const BootstrapStep = {
  Identity: 'IDENTITY',
  Project: 'PROJECT',
  VirtualLab: 'VIRTUAL_LAB',
} as const;

export const BootstrapStepStatus = {
  Completed: 'COMPLETED',
  Error: 'ERROR',
  InProgress: 'IN_PROGRESS',
  Passed: 'PASSED',
  Retryable: 'RETRYABLE',
} as const;

export const ComputeCell = {
  CellA: 'CELL_A',
  CellB: 'CELL_B',
} as const;

export const CourseStatus = {
  Active: 'ACTIVE',
  Draft: 'DRAFT',
  Voided: 'VOIDED',
} as const;

export const CreditPurchaseStatus = {
  Processing: 'PROCESSING',
  RequiresAction: 'REQUIRES_ACTION',
  Succeeded: 'SUCCEEDED',
} as const;

export const EmailVerificationStatus = {
  CodeSent: 'CODE_SENT',
  Expired: 'EXPIRED',
  Locked: 'LOCKED',
  NotMatch: 'NOT_MATCH',
  Registered: 'REGISTERED',
  Verified: 'VERIFIED',
  Waiting: 'WAITING',
} as const;

export const EnrolmentState = {
  Active: 'ACTIVE',
  Failed: 'FAILED',
  Provisioning: 'PROVISIONING',
} as const;

export const ErrorCode = {
  BootstrapRateLimited: 'BOOTSTRAP_RATE_LIMITED',
  CardCountryMismatch: 'CARD_COUNTRY_MISMATCH',
  Conflict: 'CONFLICT',
  CourseAlreadyExists: 'COURSE_ALREADY_EXISTS',
  CourseBusy: 'COURSE_BUSY',
  CourseDatesInvalid: 'COURSE_DATES_INVALID',
  CourseDropDateNotPassed: 'COURSE_DROP_DATE_NOT_PASSED',
  CourseDropDatePassed: 'COURSE_DROP_DATE_PASSED',
  CourseEnded: 'COURSE_ENDED',
  CourseInstitutionMismatch: 'COURSE_INSTITUTION_MISMATCH',
  CourseIsActive: 'COURSE_IS_ACTIVE',
  CourseLabBudgetLocked: 'COURSE_LAB_BUDGET_LOCKED',
  CourseLabNotAllowed: 'COURSE_LAB_NOT_ALLOWED',
  CourseNotActive: 'COURSE_NOT_ACTIVE',
  CourseNotDraft: 'COURSE_NOT_DRAFT',
  CourseNotFound: 'COURSE_NOT_FOUND',
  CourseNotStarted: 'COURSE_NOT_STARTED',
  CreditsInvalid: 'CREDITS_INVALID',
  CreditsNotApplied: 'CREDITS_NOT_APPLIED',
  CreditRateNotFound: 'CREDIT_RATE_NOT_FOUND',
  CreditRateOverlaps: 'CREDIT_RATE_OVERLAPS',
  CurrencyInvalid: 'CURRENCY_INVALID',
  EmailAlreadyVerified: 'EMAIL_ALREADY_VERIFIED',
  EmailCheckRateLimited: 'EMAIL_CHECK_RATE_LIMITED',
  EmailCodeInvalid: 'EMAIL_CODE_INVALID',
  EmailCodeNotActive: 'EMAIL_CODE_NOT_ACTIVE',
  EmailCodeRateLimited: 'EMAIL_CODE_RATE_LIMITED',
  EmailVerifyRateLimited: 'EMAIL_VERIFY_RATE_LIMITED',
  EnrolmentAlreadyClaimed: 'ENROLMENT_ALREADY_CLAIMED',
  EnrolmentAlreadyExists: 'ENROLMENT_ALREADY_EXISTS',
  EnrolmentDropped: 'ENROLMENT_DROPPED',
  EnrolmentNotClaimed: 'ENROLMENT_NOT_CLAIMED',
  EnrolmentNotFound: 'ENROLMENT_NOT_FOUND',
  EnrolmentNotReady: 'ENROLMENT_NOT_READY',
  IdempotencyKeyInvalid: 'IDEMPOTENCY_KEY_INVALID',
  IdempotencyKeyRequired: 'IDEMPOTENCY_KEY_REQUIRED',
  IdempotencyKeyReused: 'IDEMPOTENCY_KEY_REUSED',
  IncidentNotOpen: 'INCIDENT_NOT_OPEN',
  InstitutionNameTaken: 'INSTITUTION_NAME_TAKEN',
  InstitutionNotFound: 'INSTITUTION_NOT_FOUND',
  InviteExpired: 'INVITE_EXPIRED',
  InviteNotFound: 'INVITE_NOT_FOUND',
  InviteNotPending: 'INVITE_NOT_PENDING',
  InviteRateLimited: 'INVITE_RATE_LIMITED',
  InviteTokenInvalid: 'INVITE_TOKEN_INVALID',
  LastAdmin: 'LAST_ADMIN',
  NothingToUpdate: 'NOTHING_TO_UPDATE',
  NotACourseLab: 'NOT_A_COURSE_LAB',
  NotAMember: 'NOT_A_MEMBER',
  OwnerAlreadyHasVirtualLab: 'OWNER_ALREADY_HAS_VIRTUAL_LAB',
  OwnerRoleLocked: 'OWNER_ROLE_LOCKED',
  PaymentDeclined: 'PAYMENT_DECLINED',
  PaymentProviderUnavailable: 'PAYMENT_PROVIDER_UNAVAILABLE',
  PaymentRejected: 'PAYMENT_REJECTED',
  ProfileEmailTaken: 'PROFILE_EMAIL_TAKEN',
  ProfileRequired: 'PROFILE_REQUIRED',
  ProjectAlreadyDeleted: 'PROJECT_ALREADY_DELETED',
  ProjectLimitReached: 'PROJECT_LIMIT_REACHED',
  ProjectNameInvalid: 'PROJECT_NAME_INVALID',
  ProjectNameTaken: 'PROJECT_NAME_TAKEN',
  ProjectNotDeleted: 'PROJECT_NOT_DELETED',
  ProjectNotFound: 'PROJECT_NOT_FOUND',
  ProjectNotReady: 'PROJECT_NOT_READY',
  PromotionCodeAlreadyUsed: 'PROMOTION_CODE_ALREADY_USED',
  PromotionCodeExhausted: 'PROMOTION_CODE_EXHAUSTED',
  PromotionCodeExpired: 'PROMOTION_CODE_EXPIRED',
  PromotionCodeNotFound: 'PROMOTION_CODE_NOT_FOUND',
  PromotionCodeNotYetValid: 'PROMOTION_CODE_NOT_YET_VALID',
  PromotionCodeOverlaps: 'PROMOTION_CODE_OVERLAPS',
  PromotionMaxUsesTooLow: 'PROMOTION_MAX_USES_TOO_LOW',
  PromotionRateLimited: 'PROMOTION_RATE_LIMITED',
  PromotionWindowInvalid: 'PROMOTION_WINDOW_INVALID',
  ProvisioningFailed: 'PROVISIONING_FAILED',
  QuoteExpired: 'QUOTE_EXPIRED',
  QuoteMismatch: 'QUOTE_MISMATCH',
  QuoteNotFound: 'QUOTE_NOT_FOUND',
  RunNotFailed: 'RUN_NOT_FAILED',
  RunNotRepairable: 'RUN_NOT_REPAIRABLE',
  RunNotWaiting: 'RUN_NOT_WAITING',
  SearchTextInvalid: 'SEARCH_TEXT_INVALID',
  SeatsNotAvailable: 'SEATS_NOT_AVAILABLE',
  SeatDropFailed: 'SEAT_DROP_FAILED',
  SeatHasNoEnrolment: 'SEAT_HAS_NO_ENROLMENT',
  SeatNotFound: 'SEAT_NOT_FOUND',
  SelfRoleChange: 'SELF_ROLE_CHANGE',
  SubscriptionAlreadyActive: 'SUBSCRIPTION_ALREADY_ACTIVE',
  SubscriptionAlreadyCanceled: 'SUBSCRIPTION_ALREADY_CANCELED',
  SubscriptionNotFound: 'SUBSCRIPTION_NOT_FOUND',
  TierNotFound: 'TIER_NOT_FOUND',
  UserNotFound: 'USER_NOT_FOUND',
  VirtualLabDeleted: 'VIRTUAL_LAB_DELETED',
  VirtualLabHasCourse: 'VIRTUAL_LAB_HAS_COURSE',
  VirtualLabNameInvalid: 'VIRTUAL_LAB_NAME_INVALID',
  VirtualLabNameTaken: 'VIRTUAL_LAB_NAME_TAKEN',
  VirtualLabNotActive: 'VIRTUAL_LAB_NOT_ACTIVE',
  VirtualLabNotFound: 'VIRTUAL_LAB_NOT_FOUND',
} as const;

export const InviteStatus = {
  Accepted: 'ACCEPTED',
  Canceled: 'CANCELED',
  Expired: 'EXPIRED',
  Pending: 'PENDING',
} as const;

export const OnboardingFeature = {
  SimulationSpikeReplay: 'SIMULATION_SPIKE_REPLAY',
  WorkspaceData: 'WORKSPACE_DATA',
  WorkspaceProject: 'WORKSPACE_PROJECT',
  WorkspaceWorkflow: 'WORKSPACE_WORKFLOW',
} as const;

export const PaymentKind = {
  Standalone: 'STANDALONE',
  Subscription: 'SUBSCRIPTION',
} as const;

export const PaymentStatus = {
  Failed: 'FAILED',
  PartiallyRefunded: 'PARTIALLY_REFUNDED',
  Pending: 'PENDING',
  Refunded: 'REFUNDED',
  Succeeded: 'SUCCEEDED',
} as const;

export const ProjectOrder = {
  CreatedAt: 'CREATED_AT',
  Name: 'NAME',
  UpdatedAt: 'UPDATED_AT',
} as const;

export const ProvisioningStatus = {
  Active: 'ACTIVE',
  Disabled: 'DISABLED',
  Failed: 'FAILED',
  Provisioning: 'PROVISIONING',
} as const;

export const Role = {
  Admin: 'ADMIN',
  Member: 'MEMBER',
  Waitlisted: 'WAITLISTED',
} as const;

export const SearchKind = {
  Project: 'PROJECT',
  VirtualLab: 'VIRTUAL_LAB',
} as const;

export const SeatDropState = {
  Dropped: 'DROPPED',
  Failed: 'FAILED',
  Processing: 'PROCESSING',
} as const;

export const SortDirection = {
  Asc: 'ASC',
  Desc: 'DESC',
} as const;

export const SpeciesSelectionMode = {
  All: 'ALL',
  Focused: 'FOCUSED',
} as const;

export const SubscriptionKind = {
  Free: 'FREE',
  Manual: 'MANUAL',
  Paid: 'PAID',
} as const;

export const SubscriptionStatus = {
  Active: 'ACTIVE',
  Canceled: 'CANCELED',
  Incomplete: 'INCOMPLETE',
  IncompleteExpired: 'INCOMPLETE_EXPIRED',
  PastDue: 'PAST_DUE',
  Paused: 'PAUSED',
  Trialing: 'TRIALING',
  Unpaid: 'UNPAID',
} as const;

export const TierCode = {
  Free: 'FREE',
  Premium: 'PREMIUM',
  Pro: 'PRO',
} as const;

export const VirtualLabKind = {
  Course: 'COURSE',
  Regular: 'REGULAR',
} as const;

export const VirtualLabOrder = {
  CreatedAt: 'CREATED_AT',
  Name: 'NAME',
  Owner: 'OWNER',
  UpdatedAt: 'UPDATED_AT',
} as const;

/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

/**
 * VirtualLabOrder
 * What a list of labs is sorted by.
 */
export const VirtualLabOrder = {
  CreatedAt: 'CREATED_AT',
  UpdatedAt: 'UPDATED_AT',
  Name: 'NAME',
  Owner: 'OWNER',
} as const;
export type TVirtualLabOrder = (typeof VirtualLabOrder)[keyof typeof VirtualLabOrder];

/** VirtualLabKind */
export const VirtualLabKind = {
  Course: 'COURSE',
  Regular: 'REGULAR',
} as const;
export type TVirtualLabKind = (typeof VirtualLabKind)[keyof typeof VirtualLabKind];

/**
 * TierCode
 * The subscription tiers.
 */
export const TierCode = {
  Free: 'FREE',
  Pro: 'PRO',
  Premium: 'PREMIUM',
} as const;
export type TTierCode = (typeof TierCode)[keyof typeof TierCode];

/**
 * SubscriptionStatus
 * Stripe's subscription statuses, upper-cased.
 */
export const SubscriptionStatus = {
  Active: 'ACTIVE',
  Trialing: 'TRIALING',
  PastDue: 'PAST_DUE',
  Unpaid: 'UNPAID',
  Canceled: 'CANCELED',
  Incomplete: 'INCOMPLETE',
  IncompleteExpired: 'INCOMPLETE_EXPIRED',
  Paused: 'PAUSED',
} as const;
export type TSubscriptionStatus = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

/**
 * SubscriptionKind
 * How a subscription was granted. MANUAL is an admin grant with no payment.
 */
export const SubscriptionKind = {
  Free: 'FREE',
  Paid: 'PAID',
  Manual: 'MANUAL',
} as const;
export type TSubscriptionKind = (typeof SubscriptionKind)[keyof typeof SubscriptionKind];

/**
 * SpeciesSelectionMode
 * ``FOCUSED`` means one hierarchy and species. ``ALL`` means no filter.
 */
export const SpeciesSelectionMode = {
  Focused: 'FOCUSED',
  All: 'ALL',
} as const;
export type TSpeciesSelectionMode =
  (typeof SpeciesSelectionMode)[keyof typeof SpeciesSelectionMode];

/**
 * SortDirection
 * Direction of a sorted list.
 */
export const SortDirection = {
  Asc: 'ASC',
  Desc: 'DESC',
} as const;
export type TSortDirection = (typeof SortDirection)[keyof typeof SortDirection];

/** SeatDropState */
export const SeatDropState = {
  Dropped: 'DROPPED',
  Failed: 'FAILED',
  Processing: 'PROCESSING',
} as const;
export type TSeatDropState = (typeof SeatDropState)[keyof typeof SeatDropState];

/**
 * SearchKind
 * What a search hit is.
 */
export const SearchKind = {
  VirtualLab: 'VIRTUAL_LAB',
  Project: 'PROJECT',
} as const;
export type TSearchKind = (typeof SearchKind)[keyof typeof SearchKind];

/**
 * Role
 * Role of a member in a lab or project.
 */
export const Role = {
  Admin: 'ADMIN',
  Member: 'MEMBER',
  Waitlisted: 'WAITLISTED',
} as const;
export type TRole = (typeof Role)[keyof typeof Role];

/**
 * RedemptionStatus
 * Life of a redemption.
 */
export const RedemptionStatus = {
  Pending: 'PENDING',
  Completed: 'COMPLETED',
  Failed: 'FAILED',
} as const;
export type TRedemptionStatus = (typeof RedemptionStatus)[keyof typeof RedemptionStatus];

/** ProvisioningStatus */
export const ProvisioningStatus = {
  Active: 'ACTIVE',
  Disabled: 'DISABLED',
  Failed: 'FAILED',
  Provisioning: 'PROVISIONING',
} as const;
export type TProvisioningStatus = (typeof ProvisioningStatus)[keyof typeof ProvisioningStatus];

/** PromotionRedemptionStatus */
export const PromotionRedemptionStatus = {
  Completed: 'COMPLETED',
  Failed: 'FAILED',
  Pending: 'PENDING',
} as const;
export type TPromotionRedemptionStatus =
  (typeof PromotionRedemptionStatus)[keyof typeof PromotionRedemptionStatus];

/**
 * ProjectOrder
 * What a list of projects is sorted by.
 */
export const ProjectOrder = {
  CreatedAt: 'CREATED_AT',
  UpdatedAt: 'UPDATED_AT',
  Name: 'NAME',
} as const;
export type TProjectOrder = (typeof ProjectOrder)[keyof typeof ProjectOrder];

/** PaymentStatus */
export const PaymentStatus = {
  Failed: 'FAILED',
  PartiallyRefunded: 'PARTIALLY_REFUNDED',
  Pending: 'PENDING',
  Refunded: 'REFUNDED',
  Succeeded: 'SUCCEEDED',
} as const;
export type TPaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

/** PaymentKind */
export const PaymentKind = {
  Subscription: 'SUBSCRIPTION',
  Standalone: 'STANDALONE',
} as const;
export type TPaymentKind = (typeof PaymentKind)[keyof typeof PaymentKind];

/**
 * OnboardingFeature
 * A part of the product that has a guided tour.
 */
export const OnboardingFeature = {
  WorkspaceData: 'WORKSPACE_DATA',
  WorkspaceProject: 'WORKSPACE_PROJECT',
  WorkspaceWorkflow: 'WORKSPACE_WORKFLOW',
  SimulationSpikeReplay: 'SIMULATION_SPIKE_REPLAY',
} as const;
export type TOnboardingFeature = (typeof OnboardingFeature)[keyof typeof OnboardingFeature];

/**
 * LabKind
 * What a virtual lab is for. The policy decides it, never the client.
 */
export const LabKind = {
  Regular: 'REGULAR',
  Course: 'COURSE',
} as const;
export type TLabKind = (typeof LabKind)[keyof typeof LabKind];

/**
 * InviteStatus
 * Life cycle of an invite.
 */
export const InviteStatus = {
  Pending: 'PENDING',
  Accepted: 'ACCEPTED',
  Canceled: 'CANCELED',
  Expired: 'EXPIRED',
} as const;
export type TInviteStatus = (typeof InviteStatus)[keyof typeof InviteStatus];

/** ErrorCode */
export const ErrorCode = {
  IdempotencyKeyRequired: 'IDEMPOTENCY_KEY_REQUIRED',
  IdempotencyKeyInvalid: 'IDEMPOTENCY_KEY_INVALID',
  IdempotencyKeyReused: 'IDEMPOTENCY_KEY_REUSED',
  Conflict: 'CONFLICT',
  RunNotWaiting: 'RUN_NOT_WAITING',
  RunNotFailed: 'RUN_NOT_FAILED',
  RunOutcomeUnknown: 'RUN_OUTCOME_UNKNOWN',
  RunNotRepairable: 'RUN_NOT_REPAIRABLE',
  IncidentNotOpen: 'INCIDENT_NOT_OPEN',
  ProvisioningFailed: 'PROVISIONING_FAILED',
  SearchTextInvalid: 'SEARCH_TEXT_INVALID',
  NothingToUpdate: 'NOTHING_TO_UPDATE',
  ProfileEmailTaken: 'PROFILE_EMAIL_TAKEN',
  ProfileRequired: 'PROFILE_REQUIRED',
  EmailCodeRateLimited: 'EMAIL_CODE_RATE_LIMITED',
  EmailVerifyRateLimited: 'EMAIL_VERIFY_RATE_LIMITED',
  EmailCodeNotActive: 'EMAIL_CODE_NOT_ACTIVE',
  EmailCodeInvalid: 'EMAIL_CODE_INVALID',
  EmailAlreadyVerified: 'EMAIL_ALREADY_VERIFIED',
  EmailCheckRateLimited: 'EMAIL_CHECK_RATE_LIMITED',
  BootstrapRateLimited: 'BOOTSTRAP_RATE_LIMITED',
  UserNotFound: 'USER_NOT_FOUND',
  VirtualLabNameInvalid: 'VIRTUAL_LAB_NAME_INVALID',
  VirtualLabNameTaken: 'VIRTUAL_LAB_NAME_TAKEN',
  OwnerAlreadyHasVirtualLab: 'OWNER_ALREADY_HAS_VIRTUAL_LAB',
  CourseLabNotAllowed: 'COURSE_LAB_NOT_ALLOWED',
  VirtualLabNotFound: 'VIRTUAL_LAB_NOT_FOUND',
  VirtualLabNotActive: 'VIRTUAL_LAB_NOT_ACTIVE',
  VirtualLabDeleted: 'VIRTUAL_LAB_DELETED',
  VirtualLabHasCourse: 'VIRTUAL_LAB_HAS_COURSE',
  ProjectNameInvalid: 'PROJECT_NAME_INVALID',
  ProjectNameTaken: 'PROJECT_NAME_TAKEN',
  ProjectLimitReached: 'PROJECT_LIMIT_REACHED',
  ProjectNotFound: 'PROJECT_NOT_FOUND',
  ProjectNotReady: 'PROJECT_NOT_READY',
  ProjectAlreadyDeleted: 'PROJECT_ALREADY_DELETED',
  ProjectNotDeleted: 'PROJECT_NOT_DELETED',
  OwnerRoleLocked: 'OWNER_ROLE_LOCKED',
  LabAdminRoleLocked: 'LAB_ADMIN_ROLE_LOCKED',
  LastAdmin: 'LAST_ADMIN',
  NotAMember: 'NOT_A_MEMBER',
  MembershipBusy: 'MEMBERSHIP_BUSY',
  SelfRoleChange: 'SELF_ROLE_CHANGE',
  InviteNotPending: 'INVITE_NOT_PENDING',
  InviteExpired: 'INVITE_EXPIRED',
  InviteTokenInvalid: 'INVITE_TOKEN_INVALID',
  InviteNotFound: 'INVITE_NOT_FOUND',
  InviteRateLimited: 'INVITE_RATE_LIMITED',
  CreditsInvalid: 'CREDITS_INVALID',
  CreditRateNotFound: 'CREDIT_RATE_NOT_FOUND',
  CreditRateOverlaps: 'CREDIT_RATE_OVERLAPS',
  CreditsNotApplied: 'CREDITS_NOT_APPLIED',
  CurrencyInvalid: 'CURRENCY_INVALID',
  TierNotFound: 'TIER_NOT_FOUND',
  QuoteNotFound: 'QUOTE_NOT_FOUND',
  QuoteExpired: 'QUOTE_EXPIRED',
  QuoteMismatch: 'QUOTE_MISMATCH',
  QuotePriceChanged: 'QUOTE_PRICE_CHANGED',
  CardCountryMismatch: 'CARD_COUNTRY_MISMATCH',
  PaymentDeclined: 'PAYMENT_DECLINED',
  PaymentRejected: 'PAYMENT_REJECTED',
  PaymentProviderUnavailable: 'PAYMENT_PROVIDER_UNAVAILABLE',
  SubscriptionAlreadyActive: 'SUBSCRIPTION_ALREADY_ACTIVE',
  SubscriptionNotFound: 'SUBSCRIPTION_NOT_FOUND',
  SubscriptionAlreadyCanceled: 'SUBSCRIPTION_ALREADY_CANCELED',
  CourseLabBudgetLocked: 'COURSE_LAB_BUDGET_LOCKED',
  PromotionCodeNotFound: 'PROMOTION_CODE_NOT_FOUND',
  PromotionCodeNotYetValid: 'PROMOTION_CODE_NOT_YET_VALID',
  PromotionCodeExpired: 'PROMOTION_CODE_EXPIRED',
  PromotionCodeExhausted: 'PROMOTION_CODE_EXHAUSTED',
  PromotionCodeAlreadyUsed: 'PROMOTION_CODE_ALREADY_USED',
  PromotionCodeOverlaps: 'PROMOTION_CODE_OVERLAPS',
  PromotionRateLimited: 'PROMOTION_RATE_LIMITED',
  PromotionWindowInvalid: 'PROMOTION_WINDOW_INVALID',
  PromotionMaxUsesTooLow: 'PROMOTION_MAX_USES_TOO_LOW',
  InstitutionNotFound: 'INSTITUTION_NOT_FOUND',
  InstitutionNameTaken: 'INSTITUTION_NAME_TAKEN',
  CourseNotFound: 'COURSE_NOT_FOUND',
  CourseNotActive: 'COURSE_NOT_ACTIVE',
  CourseNotStarted: 'COURSE_NOT_STARTED',
  CourseEnded: 'COURSE_ENDED',
  CourseDropDatePassed: 'COURSE_DROP_DATE_PASSED',
  CourseDropDateNotPassed: 'COURSE_DROP_DATE_NOT_PASSED',
  CourseDatesInvalid: 'COURSE_DATES_INVALID',
  CourseNotDraft: 'COURSE_NOT_DRAFT',
  CourseIsActive: 'COURSE_IS_ACTIVE',
  CourseBusy: 'COURSE_BUSY',
  CourseAlreadyExists: 'COURSE_ALREADY_EXISTS',
  CourseInstitutionMismatch: 'COURSE_INSTITUTION_MISMATCH',
  NotACourseLab: 'NOT_A_COURSE_LAB',
  EnrolmentNotFound: 'ENROLMENT_NOT_FOUND',
  EnrolmentDropped: 'ENROLMENT_DROPPED',
  EnrolmentAlreadyClaimed: 'ENROLMENT_ALREADY_CLAIMED',
  EnrolmentNotClaimed: 'ENROLMENT_NOT_CLAIMED',
  EnrolmentNotReady: 'ENROLMENT_NOT_READY',
  EnrolmentBusy: 'ENROLMENT_BUSY',
  EnrolmentAlreadyExists: 'ENROLMENT_ALREADY_EXISTS',
  SeatsNotAvailable: 'SEATS_NOT_AVAILABLE',
  SeatNotFound: 'SEAT_NOT_FOUND',
  SeatHasNoEnrolment: 'SEAT_HAS_NO_ENROLMENT',
  SeatDropFailed: 'SEAT_DROP_FAILED',
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
  NotFound: 'NOT_FOUND',
  KeycloakUnavailable: 'KEYCLOAK_UNAVAILABLE',
  Internal: 'INTERNAL',
  ServiceBusy: 'SERVICE_BUSY',
  BadUserInput: 'BAD_USER_INPUT',
  InvalidPage: 'INVALID_PAGE',
  InvalidSignature: 'INVALID_SIGNATURE',
  WebhookNotConfigured: 'WEBHOOK_NOT_CONFIGURED',
  PayloadTooLarge: 'PAYLOAD_TOO_LARGE',
} as const;
export type TErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** EnrolmentState */
export const EnrolmentState = {
  Active: 'ACTIVE',
  Failed: 'FAILED',
  Provisioning: 'PROVISIONING',
} as const;
export type TEnrolmentState = (typeof EnrolmentState)[keyof typeof EnrolmentState];

/** EmailVerificationStatus */
export const EmailVerificationStatus = {
  CodeSent: 'CODE_SENT',
  Expired: 'EXPIRED',
  Locked: 'LOCKED',
  NotMatch: 'NOT_MATCH',
  Registered: 'REGISTERED',
  Verified: 'VERIFIED',
  Waiting: 'WAITING',
} as const;
export type TEmailVerificationStatus =
  (typeof EmailVerificationStatus)[keyof typeof EmailVerificationStatus];

/** CreditPurchaseStatus */
export const CreditPurchaseStatus = {
  Processing: 'PROCESSING',
  RequiresAction: 'REQUIRES_ACTION',
  Succeeded: 'SUCCEEDED',
} as const;
export type TCreditPurchaseStatus =
  (typeof CreditPurchaseStatus)[keyof typeof CreditPurchaseStatus];

/** CreditGrantStatus */
export const CreditGrantStatus = {
  Applied: 'APPLIED',
  Applying: 'APPLYING',
  Failed: 'FAILED',
  Pending: 'PENDING',
} as const;
export type TCreditGrantStatus = (typeof CreditGrantStatus)[keyof typeof CreditGrantStatus];

/** CourseStatus */
export const CourseStatus = {
  Active: 'ACTIVE',
  Draft: 'DRAFT',
  Voided: 'VOIDED',
} as const;
export type TCourseStatus = (typeof CourseStatus)[keyof typeof CourseStatus];

/**
 * ComputeCell
 * Where a lab's jobs run.
 */
export const ComputeCell = {
  CellA: 'CELL_A',
  CellB: 'CELL_B',
} as const;
export type TComputeCell = (typeof ComputeCell)[keyof typeof ComputeCell];

/** CleanupState */
export const CleanupState = {
  Done: 'DONE',
  Failed: 'FAILED',
  Running: 'RUNNING',
} as const;
export type TCleanupState = (typeof CleanupState)[keyof typeof CleanupState];

/** BootstrapStepStatus */
export const BootstrapStepStatus = {
  Completed: 'COMPLETED',
  Error: 'ERROR',
  InProgress: 'IN_PROGRESS',
  Passed: 'PASSED',
  Retryable: 'RETRYABLE',
} as const;
export type TBootstrapStepStatus = (typeof BootstrapStepStatus)[keyof typeof BootstrapStepStatus];

/** BootstrapStep */
export const BootstrapStep = {
  Identity: 'IDENTITY',
  Project: 'PROJECT',
  VirtualLab: 'VIRTUAL_LAB',
} as const;
export type TBootstrapStep = (typeof BootstrapStep)[keyof typeof BootstrapStep];

/** BootstrapRunStatus */
export const BootstrapRunStatus = {
  Completed: 'COMPLETED',
  Failed: 'FAILED',
  Pending: 'PENDING',
  Running: 'RUNNING',
  Waiting: 'WAITING',
} as const;
export type TBootstrapRunStatus = (typeof BootstrapRunStatus)[keyof typeof BootstrapRunStatus];

/** BillingInterval */
export const BillingInterval = {
  Month: 'MONTH',
  Year: 'YEAR',
} as const;
export type TBillingInterval = (typeof BillingInterval)[keyof typeof BillingInterval];

/** BillingFlow */
export const BillingFlow = {
  Standalone: 'STANDALONE',
  Subscription: 'SUBSCRIPTION',
} as const;
export type TBillingFlow = (typeof BillingFlow)[keyof typeof BillingFlow];

/** AcceptInviteBody */
export type TAcceptInviteBody = {
  /** Token */
  token: string;
};

/** AcceptInvitePayload */
export type TAcceptInvitePayload = {
  invite: TInvite | null;
  role: TRole | null;
};

/** AddressInput */
export type TAddressInput = {
  /** Locality */
  locality?: string | null;
  /** Postalcode */
  postalCode?: string | null;
  /** Region */
  region?: string | null;
  /** Street */
  street?: string | null;
};

/** AdminCancelSubscriptionBody */
export type TAdminCancelSubscriptionBody = {
  /** Reason */
  reason?: string | null;
};

/** AdminCancelSubscriptionPayload */
export type TAdminCancelSubscriptionPayload = {
  processing: boolean;
  subscription: TSubscription | null;
};

/** AdminChangeMemberRoleBody */
export type TAdminChangeMemberRoleBody = {
  /** Role of a member in a lab or project. */
  role: TRole;
};

/** AdminCreditGrant */
export type TAdminCreditGrant = {
  /** @format decimal */
  amount: string;
  appliedAt: string | null;
  /** @format date-time */
  createdAt: string;
  lastError: string | null;
  status: TCreditGrantStatus;
  /** @format uuid */
  uuid: string;
  /** @format uuid */
  virtualLabUuid: string;
};

/** AdminPayment */
export type TAdminPayment = {
  userId: string | null;
};

/** AdminPaymentPage */
export type TAdminPaymentPage = {
  items: TAdminPayment[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** AdminProject */
export type TAdminProject = {
  /** @format date-time */
  createdAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
  description: string | null;
  name: string;
  /** @format uuid */
  ownerId: string;
  status: TProvisioningStatus;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  virtualLabName: string;
  /** @format uuid */
  virtualLabUuid: string;
};

/** AdminProjectPage */
export type TAdminProjectPage = {
  items: TAdminProject[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** AdminTier */
export type TAdminTier = {
  active: boolean;
  /** The subscription tiers. */
  code: TTierCode;
  /** @format date-time */
  createdAt: string;
  description: string | null;
  features: null;
  metadata: null;
  name: string;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
};

/** AdminUpdateProjectBody */
export type TAdminUpdateProjectBody = {
  /** Description */
  description?: string | null;
  /** Name */
  name?: string | null;
};

/** AdminUser */
export type TAdminUser = {
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string;
  /** @format uuid */
  uuid: string;
};

/** AdminUserPage */
export type TAdminUserPage = {
  items: TAdminUser[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** AdminUser */
export type TAdminUserWithMemberships = {
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  memberships: TUserMemberships;
  username: string;
  /** @format uuid */
  uuid: string;
};

/** AdminVirtualLab */
export type TAdminVirtualLab = {
  computeCell: string;
  /** @format date-time */
  createdAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
  description: string | null;
  entity: string;
  kind: TVirtualLabKind;
  name: string;
  /** @format uuid */
  ownerId: string;
  projectCount: number;
  projectLimit: number | null;
  referenceEmail: string;
  referenceEmailVerifiedAt: string | null;
  status: TProvisioningStatus;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
};

/** AdminVirtualLabPage */
export type TAdminVirtualLabPage = {
  items: TAdminVirtualLab[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** AssignSeatsBody */
export type TAssignSeatsBody = {
  /** Students */
  students: TStudentInput[];
};

/** Balance */
export type TBalance = {
  /** @format decimal */
  balance: string;
  /** @format decimal */
  reservation: string;
};

/** BasicUserError */
export type TBasicUserError = {
  __typename: 'BasicUserError';
  code: TErrorCode;
  message: string;
  path: string[] | null;
};

/** BillingAddressInput */
export type TBillingAddressInput = {
  /** City */
  city?: string | null;
  /**
   * Country
   * @pattern ^[A-Za-z]{2}$
   */
  country: string;
  /** Line1 */
  line1?: string | null;
  /** Line2 */
  line2?: string | null;
  /** Name */
  name?: string | null;
  /** Postalcode */
  postalCode?: string | null;
  /** State */
  state?: string | null;
};

/** BillingQuote */
export type TBillingQuote = {
  credits: number | null;
  currency: string;
  discountPct: number | null;
  /** @format date-time */
  expiresAt: string;
  flow: TBillingFlow;
  subtotalMinor: number;
  taxCountry: string | null;
  taxMinor: number;
  totalMinor: number;
  /** @format uuid */
  uuid: string;
  virtualLabUuid: string | null;
};

/** BootstrapProfileInput */
export type TBootstrapProfileInput = {
  /**
   * Country
   * @pattern ^[A-Za-z]{2}$
   */
  country: string;
  /**
   * Email
   * @format email
   * @maxLength 250
   */
  email: string;
  /**
   * Firstname
   * @minLength 1
   * @maxLength 100
   * @pattern ^(?:[^\W_]|[ .'-])+$
   */
  firstName: string;
  /**
   * Lastname
   * @minLength 1
   * @maxLength 100
   * @pattern ^(?:[^\W_]|[ .'-])+$
   */
  lastName: string;
};

/** BootstrapStepEvent */
export type TBootstrapStepEvent = {
  errorCode: string | null;
  message: string;
  progress: number;
  status: TBootstrapStepStatus;
  step: TBootstrapStep;
};

/** BootstrapWorkspaceBody */
export type TBootstrapWorkspaceBody = {
  /** Entity */
  entity?: string | null;
  profile?: TBootstrapProfileInput | null;
  /** Virtuallabname */
  virtualLabName?: string | null;
};

/** CancelSubscriptionBody */
export type TCancelSubscriptionBody = {
  /** Reason */
  reason?: string | null;
};

/** CancelSubscriptionPayload */
export type TCancelSubscriptionPayload = {
  processing: boolean;
  subscription: TSubscription | null;
};

/** ChangeMemberRoleBody */
export type TChangeMemberRoleBody = {
  /** Role of a member in a lab or project. */
  role: TRole;
};

/** ClaimedCourse */
export type TClaimedCourse = {
  /** @format date-time */
  endDate: string;
  institutionName: string;
  /** @format date-time */
  startDate: string;
  /** @format uuid */
  uuid: string;
  virtualLabName: string;
  /** @format uuid */
  virtualLabUuid: string;
};

/** ConfirmEmailVerificationBody */
export type TConfirmEmailVerificationBody = {
  /**
   * Code
   * @pattern ^\d{6}$
   */
  code: string;
  /**
   * Email
   * @format email
   * @maxLength 250
   */
  email: string;
};

/** Country */
export type TCountry = {
  code: string;
  name: string;
};

/** Course */
export type TCourse = {
  /** @format date-time */
  createdAt: string;
  creditsPerSeat: number;
  /** @format date-time */
  endDate: string;
  id: string;
  /** @format uuid */
  institutionUuid: string;
  /** @format date-time */
  lastDropDate: string;
  /** @format date-time */
  startDate: string;
  status: TCourseStatus;
  /** @format uuid */
  templateProjectUuid: string;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  /** @format uuid */
  virtualLabUuid: string;
};

/** CoursePage */
export type TCoursePage = {
  items: TCourse[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** CoursePayload */
export type TCoursePayload = {
  course: TCourse | null;
  processing: boolean;
};

/** CourseWindDown */
export type TCourseWindDown = {
  budgetDepleted: boolean;
  done: boolean;
  pendingDrops: number;
  startedDrops: number;
};

/** CreateBillingQuoteBody */
export type TCreateBillingQuoteBody = {
  billingAddress: TBillingAddressInput;
  /** Credits */
  credits?: number | null;
  /**
   * Currency
   * @pattern ^[A-Za-z]{3}$
   */
  currency: string;
  flow: TBillingFlow;
  interval?: TBillingInterval | null;
  tier?: TTierCode | null;
};

/** CreateCourseBody */
export type TCreateCourseBody = {
  /**
   * Enddate
   * @format date-time
   */
  endDate: string;
  /**
   * Institutionuuid
   * @format uuid
   */
  institutionUuid: string;
  /**
   * Lastdropdate
   * @format date-time
   */
  lastDropDate: string;
  /**
   * Startdate
   * @format date-time
   */
  startDate: string;
  /**
   * Templateprojectuuid
   * @format uuid
   */
  templateProjectUuid: string;
};

/** CreateInstitutionBody */
export type TCreateInstitutionBody = {
  /**
   * Contactemail
   * @format email
   * @maxLength 250
   */
  contactEmail: string;
  /**
   * Name
   * @minLength 1
   * @maxLength 250
   */
  name: string;
};

/** CreateProjectBody */
export type TCreateProjectBody = {
  /** Description */
  description?: string | null;
  /**
   * Name
   * @minLength 1
   * @maxLength 250
   */
  name: string;
};

/** CreatePromotionCodeBody */
export type TCreatePromotionCodeBody = {
  /**
   * Active
   * @default true
   */
  active?: boolean;
  /**
   * Code
   * @minLength 3
   * @maxLength 50
   */
  code: string;
  /**
   * Creditsamount
   * @exclusiveMin 0
   */
  creditsAmount: number;
  /** Description */
  description?: string | null;
  /** Maxtotaluses */
  maxTotalUses?: number | null;
  /**
   * Maxusesperuserperperiod
   * @exclusiveMin 0
   * @default 1
   */
  maxUsesPerUserPerPeriod?: number;
  /**
   * Validfrom
   * @format date-time
   */
  validFrom: string;
  /**
   * Validuntil
   * @format date-time
   */
  validUntil: string;
  /**
   * Validityperioddays
   * @exclusiveMin 0
   */
  validityPeriodDays: number;
};

/** CreateSubscriptionBody */
export type TCreateSubscriptionBody = {
  /**
   * Paymentmethodid
   * @minLength 1
   * @maxLength 255
   */
  paymentMethodId: string;
  /**
   * Quoteuuid
   * @format uuid
   */
  quoteUuid: string;
  /**
   * Syncbillingaddresstoprofile
   * @default true
   */
  syncBillingAddressToProfile?: boolean;
};

/** CreateSubscriptionPayload */
export type TCreateSubscriptionPayload = {
  processing: boolean;
  subscription: TSubscription | null;
};

/** CreateVirtualLabBody */
export type TCreateVirtualLabBody = {
  /**
   * Where a lab's jobs run.
   * @default "CELL_A"
   */
  computeCell?: TComputeCell;
  /** Description */
  description?: string | null;
  /**
   * Entity
   * @minLength 1
   * @maxLength 250
   */
  entity: string;
  /**
   * What a virtual lab is for. The policy decides it, never the client.
   * @default "REGULAR"
   */
  kind?: TLabKind;
  /**
   * Name
   * @minLength 1
   * @maxLength 250
   */
  name: string;
  /**
   * Referenceemail
   * @format email
   * @maxLength 250
   */
  referenceEmail: string;
};

/** CreditConversion */
export type TCreditConversion = {
  credits: number;
  currency: string;
  discountPct: number;
  /** @format decimal */
  rate: string;
  subtotalMinor: number;
};

/** CreditPackageRate */
export type TCreditPackageRate = {
  activatedAt: string | null;
  active: boolean;
  /** @format date-time */
  createdAt: string;
  currency: string;
  deactivatedAt: string | null;
  discountPct: number;
  maxCredits: number | null;
  minCredits: number;
  /** @format decimal */
  rate: string;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
};

/** CreditPurchase */
export type TCreditPurchase = {
  clientSecret: string | null;
  paymentIntentId: string | null;
  receiptUrl: string | null;
  status: TCreditPurchaseStatus;
};

/** DeleteCoursePayload */
export type TDeleteCoursePayload = {
  deleted: boolean;
  windDown: TCourseWindDown | null;
};

/** DeletePayload */
export type TDeletePayload = {
  cleanup: TCleanupState | null;
  deleted: boolean;
};

/** DropSeatsBody */
export type TDropSeatsBody = {
  /** Seatuuids */
  seatUuids: string[];
};

/** EmailVerificationPayload */
export type TEmailVerificationPayload = {
  remainingAttempts: number | null;
  remainingSeconds: number | null;
  status: TEmailVerificationStatus | null;
};

/** Enrolment */
export type TEnrolment = {
  activatedAt: string | null;
  claimedBy: string | null;
  contactEmail: string;
  /** @format uuid */
  courseUuid: string;
  /** @format date-time */
  createdAt: string;
  droppedAt: string | null;
  isDropped: boolean;
  /** @format uuid */
  projectUuid: string;
  seatUuid: string | null;
  state: TEnrolmentState;
  studentId: string;
  /** @format uuid */
  uuid: string;
};

/** EnrolmentPage */
export type TEnrolmentPage = {
  items: TEnrolment[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** Enrolment */
export type TEnrolmentWithCourse = {
  activatedAt: string | null;
  claimedBy: string | null;
  contactEmail: string;
  course: TClaimedCourse | null;
  /** @format uuid */
  courseUuid: string;
  /** @format date-time */
  createdAt: string;
  droppedAt: string | null;
  isDropped: boolean;
  /** @format uuid */
  projectUuid: string;
  seatUuid: string | null;
  state: TEnrolmentState;
  studentId: string;
  /** @format uuid */
  uuid: string;
};

/** GrantCreditsBody */
export type TGrantCreditsBody = {
  /** Amount */
  amount: number | string;
  /** Reason */
  reason?: string | null;
};

/** GrantCreditsPayload */
export type TGrantCreditsPayload = {
  creditGrant: TAdminCreditGrant | null;
  processing: boolean;
};

/** Institution */
export type TInstitution = {
  contactEmail: string;
  /** @format date-time */
  createdAt: string;
  name: string;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
};

/** InstitutionPage */
export type TInstitutionPage = {
  items: TInstitution[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** Invite */
export type TInvite = {
  acceptedAt: string | null;
  /** @format date-time */
  createdAt: string;
  email: string;
  /** @format date-time */
  expiresAt: string;
  id: string;
  inviteeUserId: string | null;
  /** @format uuid */
  inviterId: string;
  projectUuid: string | null;
  /** Role of a member in a lab or project. */
  role: TRole;
  /** Life cycle of an invite. */
  status: TInviteStatus;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  /** @format uuid */
  virtualLabUuid: string;
};

/** InviteMemberBody */
export type TInviteMemberBody = {
  /**
   * Email
   * @format email
   * @maxLength 250
   */
  email: string;
  /** Role of a member in a lab or project. */
  role: TRole;
};

/** InvitePage */
export type TInvitePage = {
  items: TInvite[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/**
 * InviteWebhookBody
 * What the invite form sends. The whole body is signed, so the target and inviter are too.
 */
export type TInviteWebhookBody = {
  /**
   * Email
   * @format email
   * @maxLength 250
   */
  email: string;
  /**
   * Inviterid
   * @format uuid
   */
  inviterId: string;
  /** Name */
  name?: string | null;
  /**
   * Projectid
   * @format uuid
   */
  projectId: string;
  /**
   * Virtuallabid
   * @format uuid
   */
  virtualLabId: string;
};

export type TJsonDict = Record<string, TJsonValue>;

export type TJsonValue = any;

/** LimitExceededError */
export type TLimitExceededError = {
  __typename: 'LimitExceededError';
  code: TErrorCode;
  limit: number;
  message: string;
  path: string[] | null;
};

/** Member */
export type TMember = {
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  /** Role of a member in a lab or project. */
  role: TRole;
  /** @format uuid */
  userId: string;
  username: string;
};

/** MemberPage */
export type TMemberPage = {
  items: TMember[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** MoveProjectBudgetBody */
export type TMoveProjectBudgetBody = {
  /** Amount */
  amount: number | string;
};

/** MoveProjectBudgetPayload */
export type TMoveProjectBudgetPayload = {
  processing: boolean;
  project: TProject | null;
};

/** OnboardingStatus */
export type TOnboardingStatus = {
  completed: boolean;
  completedAt: string | null;
  currentStep: number | null;
  dismissed: boolean;
  /** A part of the product that has a guided tour. */
  feature: TOnboardingFeature;
};

/** Payment */
export type TPayment = {
  amountPaidMinor: number;
  amountSubtotalMinor: number | null;
  amountTaxMinor: number | null;
  amountTotalMinor: number | null;
  cardBrand: string | null;
  cardExpMonth: number | null;
  cardExpYear: number | null;
  cardLast4: string | null;
  /** @format date-time */
  createdAt: string;
  creditsPurchased: number | null;
  currency: string;
  invoicePdfUrl: string | null;
  kind: TPaymentKind;
  paidAt: string | null;
  periodEnd: string | null;
  periodStart: string | null;
  receiptUrl: string | null;
  status: TPaymentStatus;
  taxCountry: string | null;
  /** @format uuid */
  uuid: string;
  virtualLabUuid: string | null;
};

/** PaymentPage */
export type TPaymentPage = {
  items: TPayment[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** Preferences */
export type TPreferences = {
  updatedAt: string | null;
  workspaceHierarchySpecies: TWorkspaceHierarchySpecies | null;
};

/**
 * Problem
 * An RFC 9457 problem. ``code`` is the stable ``ErrorCode``.
 *
 * ``errors`` lists every detail: the GraphQL payload errors, or the validation errors of a
 * bad body.
 */
export type TProblem = {
  code: TErrorCode;
  /** Detail */
  detail: string;
  /** Errors */
  errors?: TJsonDict[] | null;
  /** Status */
  status: number;
  /** Title */
  title: string;
  /**
   * Type
   * @default "about:blank"
   */
  type?: string;
};

/** Profile */
export type TProfile = {
  address: TProfileAddress | null;
  country: string | null;
  email: string | null;
  emailVerified: boolean;
  firstName: string | null;
  lastName: string | null;
  username: string;
  /** @format uuid */
  uuid: string;
};

/** ProfileAddress */
export type TProfileAddress = {
  locality: string | null;
  postalCode: string | null;
  region: string | null;
  street: string | null;
};

/** Project */
export type TProject = {
  /** @format date-time */
  createdAt: string;
  description: string | null;
  id: string;
  memberCount: number;
  name: string;
  /** @format uuid */
  ownerId: string;
  status: TProvisioningStatus;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  /** Role of a member in a lab or project. */
  viewerRole: TRole;
  /** @format uuid */
  virtualLabUuid: string;
};

/** Project */
export type TProject1 = {
  __typename: 'Project';
  /** @format date-time */
  createdAt: string;
  description: string | null;
  id: string;
  memberCount: number;
  name: string;
  /** @format uuid */
  ownerId: string;
  status: TProvisioningStatus;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  /** Role of a member in a lab or project. */
  viewerRole: TRole;
  /** @format uuid */
  virtualLabUuid: string;
};

/** ProjectPage */
export type TProjectPage = {
  items: TProject[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** ProjectVirtualLab */
export type TProjectVirtualLab = {
  /** @format uuid */
  projectUuid: string;
  /** @format uuid */
  virtualLabUuid: string;
};

/** PromotionAnalytics */
export type TPromotionAnalytics = {
  activePromotions: number;
  expiredPromotions: number;
  /** @format decimal */
  totalCreditsDistributed: string;
  totalPromotions: number;
  totalRedemptions: number;
};

/** PromotionCode */
export type TPromotionCode = {
  active: boolean;
  code: string;
  /** @format date-time */
  createdAt: string;
  createdBy: string | null;
  /** @format decimal */
  creditsAmount: string;
  description: string | null;
  maxTotalUses: number | null;
  maxUsesPerUserPerPeriod: number;
  redeemedCount: number;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  /** @format date-time */
  validFrom: string;
  /** @format date-time */
  validUntil: string;
  validityPeriodDays: number;
};

/** PromotionCodePage */
export type TPromotionCodePage = {
  items: TPromotionCode[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** PromotionCodeRedemption */
export type TPromotionCodeRedemption = {
  code: string;
  creditGrantUuid: string | null;
  /** @format decimal */
  credits: string;
  errorMessage: string | null;
  /** @format uuid */
  promotionCodeUuid: string;
  /** @format date-time */
  redeemedAt: string;
  status: TPromotionRedemptionStatus;
  /** @format uuid */
  userUuid: string;
  /** @format uuid */
  uuid: string;
  virtualLabName: string | null;
  /** @format uuid */
  virtualLabUuid: string;
};

/** PromotionCodeRedemptionPage */
export type TPromotionCodeRedemptionPage = {
  items: TPromotionCodeRedemption[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** PromotionCodeRedemptionStats */
export type TPromotionCodeRedemptionStats = {
  completed: number;
  /** @format decimal */
  creditsDistributed: string;
  failed: number;
  pending: number;
  total: number;
  uniqueUsers: number;
  uniqueVirtualLabs: number;
};

/** PromotionRedemption */
export type TPromotionRedemption = {
  /** @format decimal */
  credits: string;
  /** @format uuid */
  uuid: string;
};

/** ProvisionSeatsBody */
export type TProvisionSeatsBody = {
  /**
   * Numberofseats
   * @exclusiveMin 0
   * @max 100
   */
  numberOfSeats: number;
};

/** ProvisionSeatsPayload */
export type TProvisionSeatsPayload = {
  batch: TSeatBatch | null;
  seats: TSeat[];
};

/** PurchaseCreditsBody */
export type TPurchaseCreditsBody = {
  /**
   * Paymentmethodid
   * @minLength 1
   * @maxLength 255
   */
  paymentMethodId: string;
  /**
   * Quoteuuid
   * @format uuid
   */
  quoteUuid: string;
  /**
   * Syncbillingaddresstoprofile
   * @default true
   */
  syncBillingAddressToProfile?: boolean;
};

/** RecentWorkspace */
export type TRecentWorkspace = {
  project: TProject | null;
  /** @format uuid */
  projectUuid: string;
  updatedAt: string | null;
  virtualLab: TVirtualLab1 | null;
  /** @format uuid */
  virtualLabUuid: string;
};

/** RedeemPromotionCodeBody */
export type TRedeemPromotionCodeBody = {
  /**
   * Code
   * @minLength 1
   * @maxLength 50
   */
  code: string;
};

/** RedeemPromotionCodePayload */
export type TRedeemPromotionCodePayload = {
  processing: boolean;
  redemption: TPromotionRedemption | null;
};

/** RemoveMemberPayload */
export type TRemoveMemberPayload = {
  removed: boolean;
};

/** RequestEmailVerificationCodeBody */
export type TRequestEmailVerificationCodeBody = {
  /**
   * Email
   * @format email
   * @maxLength 250
   */
  email: string;
};

/** RestoreProjectPayload */
export type TRestoreProjectPayload = {
  processing: boolean;
  project: TAdminProject | null;
};

/** ResumeWorkspaceBootstrapBody */
export type TResumeWorkspaceBootstrapBody = {
  /** Projectname */
  projectName?: string | null;
  /** Virtuallabname */
  virtualLabName?: string | null;
};

/** SearchResult */
export type TSearchResult = {
  node: TVirtualLab | TProject1;
  score: number;
};

/** SearchResultPage */
export type TSearchResultPage = {
  items: TSearchResult[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** Seat */
export type TSeat = {
  /** @format uuid */
  batchUuid: string;
  /** @format uuid */
  courseUuid: string;
  /** @format date-time */
  createdAt: string;
  creditValue: number;
  enrolmentUuid: string | null;
  /** @format date-time */
  expiryDate: string;
  isConsumed: boolean;
  previouslyDropped: boolean;
  /** @format uuid */
  uuid: string;
};

/** SeatAssignment */
export type TSeatAssignment = {
  email: string;
  enrolment: TEnrolment | null;
  error: (TBasicUserError | TLimitExceededError) | null;
  state: TEnrolmentState;
  studentId: string;
};

/** SeatBatch */
export type TSeatBatch = {
  /** @format uuid */
  batchUuid: string;
  courseUuids: string[];
  /** @format date-time */
  createdAt: string;
  /** @format date-time */
  expiryDate: string;
  freeSeats: number;
  /** @format uuid */
  institutionUuid: string;
  numberOfSeats: number;
  usedSeats: number;
};

/** SeatBatchPage */
export type TSeatBatchPage = {
  items: TSeatBatch[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** SeatDrop */
export type TSeatDrop = {
  error: (TBasicUserError | TLimitExceededError) | null;
  seatRecovered: boolean | null;
  /** @format uuid */
  seatUuid: string;
  state: TSeatDropState;
};

/** SeatPage */
export type TSeatPage = {
  items: TSeat[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** SetComputeCellBody */
export type TSetComputeCellBody = {
  /** Where a lab's jobs run. */
  computeCell: TComputeCell;
};

/** SetOnboardingStatusBody */
export type TSetOnboardingStatusBody = {
  /** Completed */
  completed?: boolean | null;
  /** Currentstep */
  currentStep?: number | null;
  /** Dismissed */
  dismissed?: boolean | null;
};

/** SetUserMayOwnManyLabsBody */
export type TSetUserMayOwnManyLabsBody = {
  /** Allowed */
  allowed: boolean;
};

/** SetUserMayOwnManyLabsPayload */
export type TSetUserMayOwnManyLabsPayload = object;

/** SetVirtualLabProjectLimitBody */
export type TSetVirtualLabProjectLimitBody = {
  /** Projectlimit */
  projectLimit: number | null;
};

/** SetupIntent */
export type TSetupIntent = {
  clientSecret: string;
  id: string;
};

/** StudentInput */
export type TStudentInput = {
  /**
   * Email
   * @format email
   * @maxLength 250
   */
  email: string;
  /**
   * Studentid
   * @minLength 1
   * @maxLength 250
   */
  studentId: string;
};

/** Subscription */
export type TSubscription = {
  amountMinor: number | null;
  cancelAtPeriodEnd: boolean;
  /** @format date-time */
  createdAt: string;
  currency: string | null;
  currentPeriodEnd: string | null;
  /** @format date-time */
  currentPeriodStart: string;
  interval: TBillingInterval | null;
  /** How a subscription was granted. MANUAL is an admin grant with no payment. */
  kind: TSubscriptionKind;
  /** Stripe's subscription statuses, upper-cased. */
  status: TSubscriptionStatus;
  /** The subscription tiers. */
  tierCode: TTierCode;
  /** @format uuid */
  userId: string;
  /** @format uuid */
  uuid: string;
  virtualLabUuid: string | null;
};

/** SubscriptionPage */
export type TSubscriptionPage = {
  items: TSubscription[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** Tier */
export type TTier = {
  /** The subscription tiers. */
  code: TTierCode;
  description: string | null;
  features: null;
  name: string;
  prices: TTierPrice[];
  sanityId: string | null;
  /** @format uuid */
  uuid: string;
};

/** TierPrice */
export type TTierPrice = {
  amountMinor: number;
  credits: number;
  currency: string;
  discountMinor: number;
  interval: TBillingInterval;
  stripePriceId: string | null;
  /** @format uuid */
  uuid: string;
};

/** TransferSeatsBody */
export type TTransferSeatsBody = {
  /**
   * All
   * @default false
   */
  all?: boolean;
  /** Amount */
  amount?: number | null;
  /**
   * Sourcecourseuuid
   * @format uuid
   */
  sourceCourseUuid: string;
  /**
   * Targetcourseuuid
   * @format uuid
   */
  targetCourseUuid: string;
};

/** TransferSeatsPayload */
export type TTransferSeatsPayload = {
  seats: TSeat[];
  transferredCount: number;
};

/** UpdateCourseBody */
export type TUpdateCourseBody = {
  /** Enddate */
  endDate?: string | null;
  /** Institutionuuid */
  institutionUuid?: string | null;
  /** Lastdropdate */
  lastDropDate?: string | null;
  /** Startdate */
  startDate?: string | null;
};

/** UpdateCreditPackageRateBody */
export type TUpdateCreditPackageRateBody = {
  /** Active */
  active?: boolean | null;
  /** Discountpct */
  discountPct?: number | null;
  /** Maxcredits */
  maxCredits?: number | null;
  /** Rate */
  rate?: number | string | null;
};

/** UpdateInstitutionBody */
export type TUpdateInstitutionBody = {
  /** Contactemail */
  contactEmail?: string | null;
  /** Name */
  name?: string | null;
};

/** UpdatePreferencesBody */
export type TUpdatePreferencesBody = {
  workspaceHierarchySpecies: TWorkspaceHierarchySpeciesInput;
};

/** UpdateProfileBody */
export type TUpdateProfileBody = {
  address?: TAddressInput | null;
  /**
   * Country
   * @pattern ^[A-Za-z]{2}$
   */
  country: string;
  /**
   * Email
   * @format email
   * @maxLength 250
   */
  email: string;
  /**
   * Firstname
   * @minLength 1
   * @maxLength 100
   * @pattern ^(?:[^\W_]|[ .'-])+$
   */
  firstName: string;
  /**
   * Lastname
   * @minLength 1
   * @maxLength 100
   * @pattern ^(?:[^\W_]|[ .'-])+$
   */
  lastName: string;
  /**
   * Syncbillingaddress
   * @default false
   */
  syncBillingAddress?: boolean;
};

/** UpdateProfilePayload */
export type TUpdateProfilePayload = {
  processing: boolean;
  profile: TProfile | null;
};

/** UpdateProjectBody */
export type TUpdateProjectBody = {
  /** Description */
  description?: string | null;
  /** Name */
  name?: string | null;
};

/** UpdatePromotionCodeBody */
export type TUpdatePromotionCodeBody = {
  /** Active */
  active?: boolean | null;
  /** Description */
  description?: string | null;
  /** Maxtotaluses */
  maxTotalUses?: number | null;
  /** Validuntil */
  validUntil?: string | null;
};

/** UpdateTierBody */
export type TUpdateTierBody = {
  /** Active */
  active?: boolean | null;
  /** Description */
  description?: string | null;
  /** Features */
  features?: null;
  /** Monthlycredits */
  monthlyCredits?: number | null;
  /** Monthlydiscountminor */
  monthlyDiscountMinor?: number | null;
  /** Name */
  name?: string | null;
  /** Yearlycredits */
  yearlyCredits?: number | null;
  /** Yearlydiscountminor */
  yearlyDiscountMinor?: number | null;
};

/** UpdateVirtualLabBody */
export type TUpdateVirtualLabBody = {
  /** Description */
  description?: string | null;
  /** Entity */
  entity?: string | null;
  /** Name */
  name?: string | null;
  /** Referenceemail */
  referenceEmail?: string | null;
};

/** UsageReport */
export type TUsageReport = {
  /** @format decimal */
  amount: string;
  count: number | null;
  duration: number | null;
  /** @format uuid */
  jobId: string;
  name: string | null;
  /** @format decimal */
  reservedAmount: string;
  reservedAt: string | null;
  reservedCount: number | null;
  reservedDuration: number | null;
  startedAt: string | null;
  subtype: string;
  type: string;
  /** @format uuid */
  userId: string;
};

/** UsageReportPage */
export type TUsageReportPage = {
  items: TUsageReport[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** UserLabMembership */
export type TUserLabMembership = {
  name: string | null;
  /** Role of a member in a lab or project. */
  role: TRole;
  /** @format uuid */
  virtualLabUuid: string;
};

/** UserMemberships */
export type TUserMemberships = {
  groups: string[];
  projects: TUserProjectMembership[];
  virtualLabs: TUserLabMembership[];
};

/** UserProjectMembership */
export type TUserProjectMembership = {
  name: string | null;
  /** @format uuid */
  projectUuid: string;
  /** Role of a member in a lab or project. */
  role: TRole;
  virtualLabUuid: string | null;
};

/** VerificationState */
export type TVerificationState = {
  request: TVerificationStep;
  verify: TVerificationStep;
};

/** VerificationStep */
export type TVerificationStep = {
  remainingAttempts: number;
  remainingSeconds: number | null;
  status: TEmailVerificationStatus;
};

/** VirtualLab */
export type TVirtualLab = {
  __typename: 'VirtualLab';
  computeCell: string;
  /** @format date-time */
  createdAt: string;
  description: string | null;
  entity: string;
  id: string;
  kind: TVirtualLabKind;
  memberCount: number;
  name: string;
  /** @format uuid */
  ownerId: string;
  projectCount: number;
  referenceEmail: string;
  referenceEmailVerifiedAt: string | null;
  status: TProvisioningStatus;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  /** Role of a member in a lab or project. */
  viewerRole: TRole;
};

/** VirtualLab */
export type TVirtualLab1 = {
  computeCell: string;
  /** @format date-time */
  createdAt: string;
  description: string | null;
  entity: string;
  id: string;
  kind: TVirtualLabKind;
  memberCount: number;
  name: string;
  /** @format uuid */
  ownerId: string;
  projectCount: number;
  referenceEmail: string;
  referenceEmailVerifiedAt: string | null;
  status: TProvisioningStatus;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  /** Role of a member in a lab or project. */
  viewerRole: TRole;
};

/** VirtualLabPage */
export type TVirtualLabPage = {
  items: TVirtualLabWithCourse[];
  pageInfo: {
    hasNextPage: boolean;
    limit: number;
    offset: number;
  };
  totalCount: number;
};

/** VirtualLab */
export type TVirtualLabWithCourse = {
  computeCell: string;
  course: TCourse | null;
  /** @format date-time */
  createdAt: string;
  description: string | null;
  entity: string;
  id: string;
  kind: TVirtualLabKind;
  memberCount: number;
  name: string;
  /** @format uuid */
  ownerId: string;
  projectCount: number;
  referenceEmail: string;
  referenceEmailVerifiedAt: string | null;
  status: TProvisioningStatus;
  /** @format date-time */
  updatedAt: string;
  /** @format uuid */
  uuid: string;
  /** Role of a member in a lab or project. */
  viewerRole: TRole;
};

/** VoidCoursePayload */
export type TVoidCoursePayload = {
  course: TCourse | null;
  windDown: TCourseWindDown | null;
};

/** WorkspaceBootstrap */
export type TWorkspaceBootstrap = {
  /** @format uuid */
  runId: string;
  status: TBootstrapRunStatus;
  steps: TBootstrapStepEvent[];
};

/** WorkspaceHierarchySpecies */
export type TWorkspaceHierarchySpecies = {
  brainRegionId: string | null;
  brainRegionName: string | null;
  hierarchyId: string | null;
  speciesName: string | null;
  /** ``FOCUSED`` means one hierarchy and species. ``ALL`` means no filter. */
  speciesSelectionMode: TSpeciesSelectionMode;
};

/** WorkspaceHierarchySpeciesInput */
export type TWorkspaceHierarchySpeciesInput = {
  /** Brainregionid */
  brainRegionId?: string | null;
  /** Brainregionname */
  brainRegionName?: string | null;
  /** Hierarchyid */
  hierarchyId?: string | null;
  /** Speciesname */
  speciesName?: string | null;
  /**
   * ``FOCUSED`` means one hierarchy and species. ``ALL`` means no filter.
   * @default "FOCUSED"
   */
  speciesSelectionMode?: TSpeciesSelectionMode;
};

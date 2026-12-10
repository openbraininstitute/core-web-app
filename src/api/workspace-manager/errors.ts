import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';

import type { FormInstance } from 'antd';
import type { TErrorCode, TUserErrorFieldsFragment } from '@/api/workspace-manager/gql/graphql';

export type TFieldError = { name: (string | number)[]; errors: string[] };
type TFormFields<Values> = Parameters<FormInstance<Values>['setFields']>[0];

export const ApiErrorCode = {
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
  NotFound: 'NOT_FOUND',
  NotAMember: 'NOT_A_MEMBER',
  CourseLabBudgetLocked: 'COURSE_LAB_BUDGET_LOCKED',
  BadUserInput: 'BAD_USER_INPUT',
  InvalidPage: 'INVALID_PAGE',
  KeycloakUnavailable: 'KEYCLOAK_UNAVAILABLE',
  ServiceBusy: 'SERVICE_BUSY',
  RateLimited: 'RATE_LIMITED',
  Internal: 'INTERNAL',
  Network: 'NETWORK',
} as const;
export type TApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

const API_ERROR_CODES: ReadonlySet<string> = new Set(Object.values(ApiErrorCode));

const RETRYABLE: ReadonlySet<TApiErrorCode> = new Set<TApiErrorCode>([
  ApiErrorCode.KeycloakUnavailable,
  ApiErrorCode.ServiceBusy,
  ApiErrorCode.Network,
]);

export type TValidationError = {
  location: ReadonlyArray<string | number>;
  message: string;
  type: string;
};

export class WorkspaceApiError extends Error {
  override readonly name = 'WorkspaceApiError';

  constructor(
    readonly code: TApiErrorCode,
    message: string,
    readonly validationErrors: ReadonlyArray<TValidationError> = [],
    options?: { cause?: unknown }
  ) {
    super(message, options);
  }

  get retryable(): boolean {
    return RETRYABLE.has(this.code);
  }
}

export type TUserErrorShape = {
  code: TErrorCode;
  message: string;
  path?: ReadonlyArray<string> | null;
};

export class PayloadError extends Error {
  override readonly name = 'PayloadError';

  constructor(readonly errors: ReadonlyArray<TUserErrorShape>) {
    super(errors.map((e) => e.message).join('\n'));
  }

  get code(): TErrorCode {
    // biome-ignore lint/style/noNonNullAssertion: built only from a non-empty list
    return this.errors[0]!.code;
  }

  has(code: TErrorCode): boolean {
    return this.errors.some((e) => e.code === code);
  }
}

function readCode(value: unknown): TApiErrorCode {
  return typeof value === 'string' && API_ERROR_CODES.has(value)
    ? (value as TApiErrorCode)
    : ApiErrorCode.Internal;
}

function readValidationErrors(value: unknown): TValidationError[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is TValidationError =>
      !!v && typeof v === 'object' && Array.isArray(v.location) && typeof v.message === 'string'
  );
}

function fromStatus(status: number): TApiErrorCode {
  if (status === 401) return ApiErrorCode.Unauthenticated;
  if (status === 403) return ApiErrorCode.Forbidden;
  if (status === 404) return ApiErrorCode.NotFound;
  if (status === 429) return ApiErrorCode.RateLimited;
  if (status === 503) return ApiErrorCode.ServiceBusy;
  return ApiErrorCode.Internal;
}

export function toApiError(error: unknown): WorkspaceApiError {
  if (error instanceof WorkspaceApiError) return error;
  if (CombinedGraphQLErrors.is(error)) {
    const [first] = error.errors;
    return new WorkspaceApiError(
      readCode(first?.extensions?.code),
      first?.message ?? error.message,
      error.errors.flatMap((e) => readValidationErrors(e.extensions?.validationErrors)),
      { cause: error }
    );
  }
  if (ServerError.is(error)) {
    return new WorkspaceApiError(fromStatus(error.statusCode), error.message, [], {
      cause: error,
    });
  }
  // fetch rejects with a TypeError when the request never got an answer.
  if (error instanceof TypeError) {
    return new WorkspaceApiError(ApiErrorCode.Network, error.message, [], { cause: error });
  }
  return new WorkspaceApiError(
    ApiErrorCode.Internal,
    error instanceof Error ? error.message : String(error),
    [],
    { cause: error }
  );
}

export function unwrapPayload<P extends { errors: ReadonlyArray<TUserErrorFieldsFragment> }>(
  payload: P | null | undefined
): P {
  if (!payload) throw new WorkspaceApiError(ApiErrorCode.Internal, 'The service sent no answer');
  if (payload.errors.length > 0) {
    throw new PayloadError(payload.errors);
  }
  return payload;
}

const API_MESSAGES: Record<TApiErrorCode, string> = {
  UNAUTHENTICATED: 'Your session has ended. Please sign in again.',
  FORBIDDEN: 'You do not have permission to do this.',
  NOT_FOUND: 'This item does not exist.',
  NOT_A_MEMBER: 'You are not a member of this project.',
  COURSE_LAB_BUDGET_LOCKED: 'Credits of a course lab can only be moved by the platform team.',
  BAD_USER_INPUT: 'Some fields are not valid.',
  INVALID_PAGE: 'This page does not exist.',
  KEYCLOAK_UNAVAILABLE: 'The sign-in service is not answering. Please try again shortly.',
  SERVICE_BUSY: 'The service is busy. Please try again shortly.',
  RATE_LIMITED: 'Too many tries. Please wait a moment and try again.',
  INTERNAL: 'Something went wrong. Please try again.',
  NETWORK: 'Could not reach the service. Check your connection and try again.',
};

export function errorMessage(error: unknown): string {
  if (error instanceof PayloadError) return error.message;
  const apiError = toApiError(error);
  if (apiError.code === ApiErrorCode.BadUserInput && apiError.validationErrors.length > 0) {
    return apiError.validationErrors.map((v) => v.message).join('\n');
  }
  return API_MESSAGES[apiError.code];
}

export function fieldErrors(error: unknown): TFieldError[] {
  const fromPath = (path: ReadonlyArray<string | number>) =>
    path[0] === 'input' ? path.slice(1) : [...path];
  if (error instanceof PayloadError) {
    return error.errors
      .filter((e) => e.path && e.path.length > 0)
      .map((e) => ({ name: fromPath(e.path ?? []), errors: [e.message] }));
  }
  return toApiError(error).validationErrors.map((v) => ({
    name: fromPath(v.location),
    errors: [v.message],
  }));
}

/** `fieldErrors` typed for one antd form; the server's paths are not checked against `Values`. */
export function formFieldErrors<Values>(error: unknown): TFormFields<Values> {
  return fieldErrors(error) as TFormFields<Values>;
}

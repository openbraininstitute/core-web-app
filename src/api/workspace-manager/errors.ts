/**
 * Workspace manager error model, client side.
 *
 * The server splits failures in two (workspace-manager docs/spec/03 §2.4):
 * - business failures are data: every mutation payload has `errors { code message path }`.
 *   `unwrapPayload` turns a non-empty list into a `PayloadError`.
 * - access, input and outage failures are top-level GraphQL errors with `extensions.code`.
 *   `toApiError` turns any Apollo error into one `WorkspaceApiError` with a stable code.
 *
 * Pattern: Error Translator at the client boundary; screens switch on codes, never on text.
 */
import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';

import { getFragmentData } from '@/api/workspace-manager/gql';
import { UserErrorFieldsFragmentDoc } from '@/api/workspace-manager/gql/graphql';

import type { FormInstance } from 'antd';
import type { FragmentType } from '@/api/workspace-manager/gql';
import type { ErrorCode } from '@/api/workspace-manager/gql/graphql';

/** What a typed antd form's `setFields` takes; the server's paths are not checked against `Values`. */
type FormFields<Values> = Parameters<FormInstance<Values>['setFields']>[0];

/** Top-level `extensions.code` values (workspace-manager `ApiErrorCode`, plus two domain
 * rules that answer top-level) and `NETWORK` when no answer came back. */
export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'NOT_A_MEMBER'
  | 'COURSE_LAB_BUDGET_LOCKED'
  | 'BAD_USER_INPUT'
  | 'INVALID_PAGE'
  | 'KEYCLOAK_UNAVAILABLE'
  | 'SERVICE_BUSY'
  | 'RATE_LIMITED'
  | 'INTERNAL'
  | 'NETWORK';

const API_ERROR_CODES: ReadonlySet<string> = new Set<ApiErrorCode>([
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'NOT_A_MEMBER',
  'COURSE_LAB_BUDGET_LOCKED',
  'BAD_USER_INPUT',
  'INVALID_PAGE',
  'KEYCLOAK_UNAVAILABLE',
  'SERVICE_BUSY',
  'RATE_LIMITED',
  'INTERNAL',
  'NETWORK',
]);

/** Worth one more try later: nothing was decided or written. */
const RETRYABLE: ReadonlySet<ApiErrorCode> = new Set<ApiErrorCode>([
  'KEYCLOAK_UNAVAILABLE',
  'SERVICE_BUSY',
  'NETWORK',
]);

/** One wrong input field of a `BAD_USER_INPUT` answer. `location` is the GraphQL path,
 * e.g. `["input", "referenceEmail"]`; `type` is the server's rule, e.g. `string_too_long`. */
export type ValidationError = {
  location: ReadonlyArray<string | number>;
  message: string;
  type: string;
};

export class WorkspaceApiError extends Error {
  override readonly name = 'WorkspaceApiError';

  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly validationErrors: ReadonlyArray<ValidationError> = [],
    options?: { cause?: unknown }
  ) {
    super(message, options);
  }

  get retryable(): boolean {
    return RETRYABLE.has(this.code);
  }
}

/** The shape every payload `UserError` shares. */
export type UserErrorShape = {
  code: ErrorCode;
  message: string;
  path?: ReadonlyArray<string> | null;
};

export class PayloadError extends Error {
  override readonly name = 'PayloadError';

  constructor(readonly errors: ReadonlyArray<UserErrorShape>) {
    super(errors.map((e) => e.message).join('\n'));
  }

  /** The first error's code; a payload with errors always has at least one. */
  get code(): ErrorCode {
    // biome-ignore lint/style/noNonNullAssertion: built only from a non-empty list
    return this.errors[0]!.code;
  }

  has(code: ErrorCode): boolean {
    return this.errors.some((e) => e.code === code);
  }
}

function readCode(value: unknown): ApiErrorCode {
  return typeof value === 'string' && API_ERROR_CODES.has(value)
    ? (value as ApiErrorCode)
    : 'INTERNAL';
}

function readValidationErrors(value: unknown): ValidationError[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is ValidationError =>
      !!v && typeof v === 'object' && Array.isArray(v.location) && typeof v.message === 'string'
  );
}

function fromStatus(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHENTICATED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 503) return 'SERVICE_BUSY';
  return 'INTERNAL';
}

/**
 * Maps any error a query or mutation can raise to one `WorkspaceApiError`.
 * A `PayloadError` passes through untouched: it is a business answer, not a failure.
 */
export function toApiError(error: unknown): WorkspaceApiError {
  if (error instanceof WorkspaceApiError) return error;
  if (CombinedGraphQLErrors.is(error)) {
    // The permission gate answers one error for the whole document (data: null), so the
    // first error decides; validation errors are spread over every error of the answer.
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
    return new WorkspaceApiError('NETWORK', error.message, [], { cause: error });
  }
  return new WorkspaceApiError(
    'INTERNAL',
    error instanceof Error ? error.message : String(error),
    [],
    { cause: error }
  );
}

/**
 * Returns the payload when its `errors { ...UserErrorFields }` list is empty, else throws a
 * `PayloadError`. A missing payload (the field was nulled) throws `INTERNAL`.
 */
export function unwrapPayload<
  P extends { errors: ReadonlyArray<FragmentType<typeof UserErrorFieldsFragmentDoc>> },
>(payload: P | null | undefined): P {
  if (!payload) throw new WorkspaceApiError('INTERNAL', 'The service sent no answer');
  if (payload.errors.length > 0) {
    throw new PayloadError(getFragmentData(UserErrorFieldsFragmentDoc, payload.errors));
  }
  return payload;
}

const API_MESSAGES: Record<ApiErrorCode, string> = {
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

/** A message fit for a toast. Payload errors carry the server's own wording. */
export function errorMessage(error: unknown): string {
  if (error instanceof PayloadError) return error.message;
  const apiError = toApiError(error);
  if (apiError.code === 'BAD_USER_INPUT' && apiError.validationErrors.length > 0) {
    return apiError.validationErrors.map((v) => v.message).join('\n');
  }
  return API_MESSAGES[apiError.code];
}

/**
 * Field errors for an antd `form.setFields` call. `input.` is dropped from the path, so
 * `["input", "referenceEmail"]` lands on the form field `referenceEmail`.
 */
// biome-ignore lint/suspicious/noExplicitAny: antd's own default for untyped forms
export function formFieldErrors<Values = any>(error: unknown): FormFields<Values> {
  const fromPath = (path: ReadonlyArray<string | number>) =>
    path[0] === 'input' ? path.slice(1) : [...path];
  if (error instanceof PayloadError) {
    return error.errors
      .filter((e) => e.path && e.path.length > 0)
      .map((e) => ({ name: fromPath(e.path ?? []), errors: [e.message] })) as FormFields<Values>;
  }
  return toApiError(error).validationErrors.map((v) => ({
    name: fromPath(v.location),
    errors: [v.message],
  })) as FormFields<Values>;
}

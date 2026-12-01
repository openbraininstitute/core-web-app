export interface ApiErrorCause {
  code?: string;
  message?: string;
  status?: number;
  details?: any;
  /** FastAPI `HTTPException` reason, from a `{ detail }` body. */
  detail?: string;
  /** RFC 9457 problem type, from a `{ type }` body (the logbook server). */
  type?: string;
}

/*
 * ApiError is a custom error class that extends the built-in Error class.
 *
 * It is used to represent errors that occur when making API requests.
 */
export class ApiError extends Error {
  override cause?: ApiErrorCause;

  constructor(message: string, cause?: ApiErrorCause) {
    super(message);
    this.name = 'ApiError';
    this.cause = cause;
  }
}

/** The backend's "not a member of this project" signal, as opposed to a real failure. */
export function isNotAuthorizedError(error: unknown): boolean {
  return error instanceof ApiError && error.cause?.code === 'NOT_AUTHORIZED';
}

/** A 403 or 404: the resource is not there for this user, as opposed to a failed request. */
export function isForbiddenOrNotFound(error: unknown): boolean {
  return error instanceof ApiError && [403, 404].includes(error.cause?.status ?? 0);
}

export default ApiError;

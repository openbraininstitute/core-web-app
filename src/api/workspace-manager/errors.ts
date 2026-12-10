import { ApiError } from '@/api/error';
import { ErrorCode } from '@/api/workspace-manager/types/schema';

import type { FormInstance } from 'antd';
import type { TErrorCode } from '@/api/workspace-manager/types/schema';

export type TFieldError = { name: (string | number)[]; errors: string[] };
type TFormFields<Values> = Parameters<FormInstance<Values>['setFields']>[0];
type TProblemDetail = {
  code?: string;
  message?: string;
  msg?: string;
  path?: (string | number)[] | null;
  location?: (string | number)[];
  loc?: (string | number)[];
};

const CODES: ReadonlySet<string> = new Set(Object.values(ErrorCode));
const WRAPPERS: ReadonlySet<string | number> = new Set(['input', 'body', 'query']);

/** The stable `code` of a workspace manager problem, or undefined for any other error. */
export function problemCode(error: unknown): TErrorCode | undefined {
  const code = error instanceof ApiError ? error.cause?.code : undefined;
  return code && CODES.has(code) ? (code as TErrorCode) : undefined;
}

export function isProblem(error: unknown, code: TErrorCode): boolean {
  return problemCode(error) === code;
}

function problemDetails(error: unknown): TProblemDetail[] {
  const details = error instanceof ApiError ? error.cause?.details : undefined;
  return Array.isArray(details) ? details : [];
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  return error instanceof ApiError && error.cause?.message ? error.cause.message : fallback;
}

export function fieldErrors(error: unknown): TFieldError[] {
  return problemDetails(error).flatMap((detail) => {
    const path = (detail.path ?? detail.location ?? detail.loc ?? []).filter(
      (part, index) => index > 0 || !WRAPPERS.has(part)
    );
    const message = detail.message ?? detail.msg;
    return path.length > 0 && message ? [{ name: path, errors: [message] }] : [];
  });
}

/** `fieldErrors` typed for one antd form; the server's paths are not checked against `Values`. */
export function formFieldErrors<Values>(error: unknown): TFormFields<Values> {
  return fieldErrors(error) as TFormFields<Values>;
}

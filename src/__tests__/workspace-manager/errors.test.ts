import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';
import { describe, expect, it } from 'vitest';

import {
  errorMessage,
  formFieldErrors,
  PayloadError,
  toApiError,
  unwrapPayload,
  WorkspaceApiError,
} from '@/api/workspace-manager/errors';

import type { TErrorCode, TUserErrorFieldsFragment } from '@/api/workspace-manager/gql/graphql';

const graphqlError = (code: string, extensions: Record<string, unknown> = {}) =>
  new CombinedGraphQLErrors({
    data: null,
    errors: [{ message: `refused: ${code}`, extensions: { code, ...extensions } }],
  });

describe('toApiError', () => {
  it.each([
    'UNAUTHENTICATED',
    'FORBIDDEN',
    'NOT_A_MEMBER',
    'COURSE_LAB_BUDGET_LOCKED',
    'KEYCLOAK_UNAVAILABLE',
  ])('keeps the top-level code %s', (code) => {
    const error = toApiError(graphqlError(code));
    expect(error).toBeInstanceOf(WorkspaceApiError);
    expect(error.code).toBe(code);
    expect(error.message).toBe(`refused: ${code}`);
  });

  it('collects validation errors of BAD_USER_INPUT', () => {
    const error = toApiError(
      graphqlError('BAD_USER_INPUT', {
        validationErrors: [
          { location: ['input', 'referenceEmail'], message: 'not an email', type: 'value_error' },
          { location: ['input', 'name'], message: 'too long', type: 'string_too_long' },
        ],
      })
    );
    expect(error.code).toBe('BAD_USER_INPUT');
    expect(error.validationErrors.map((v) => v.type)).toEqual(['value_error', 'string_too_long']);
    expect(errorMessage(error)).toBe('not an email\ntoo long');
    expect(formFieldErrors(error)).toEqual([
      { name: ['referenceEmail'], errors: ['not an email'] },
      { name: ['name'], errors: ['too long'] },
    ]);
  });

  it('maps an unknown code to INTERNAL', () => {
    expect(toApiError(graphqlError('SOMETHING_NEW')).code).toBe('INTERNAL');
  });

  it('maps HTTP errors by status, and 503 is worth a retry', () => {
    const busy = new ServerError('busy', {
      response: new Response(null, { status: 503 }),
      bodyText: '',
    });
    expect(toApiError(busy).code).toBe('SERVICE_BUSY');
    expect(toApiError(busy).retryable).toBe(true);
    const denied = new ServerError('no', {
      response: new Response(null, { status: 401 }),
      bodyText: '',
    });
    expect(toApiError(denied).code).toBe('UNAUTHENTICATED');
    expect(toApiError(denied).retryable).toBe(false);
  });

  it('maps a request that got no answer to NETWORK', () => {
    const error = toApiError(new TypeError('Failed to fetch'));
    expect(error.code).toBe('NETWORK');
    expect(error.retryable).toBe(true);
  });
});

describe('unwrapPayload', () => {
  const error = (code: TErrorCode, path: string[] | null = null): TUserErrorFieldsFragment => ({
    __typename: 'BasicUserError',
    code,
    message: `failed: ${code}`,
    path,
  });

  it('returns a payload with no errors', () => {
    const payload = { project: { uuid: 'p-1' }, errors: [] };
    expect(unwrapPayload(payload)).toBe(payload);
  });

  it('throws a PayloadError with the codes of a business failure', () => {
    const payload = { project: null, errors: [error('PROJECT_NAME_TAKEN', ['input', 'name'])] };
    const run = () => unwrapPayload(payload);
    expect(run).toThrow(PayloadError);
    try {
      run();
    } catch (thrown) {
      const failure = thrown as PayloadError;
      expect(failure.code).toBe('PROJECT_NAME_TAKEN');
      expect(failure.has('PROJECT_NAME_TAKEN')).toBe(true);
      expect(errorMessage(failure)).toBe('failed: PROJECT_NAME_TAKEN');
      expect(formFieldErrors(failure)).toEqual([
        { name: ['name'], errors: ['failed: PROJECT_NAME_TAKEN'] },
      ]);
    }
  });

  it('throws INTERNAL when the payload is missing', () => {
    expect(() => unwrapPayload(null)).toThrow(WorkspaceApiError);
  });
});

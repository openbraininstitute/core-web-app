import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/error';
import { errorMessage, fieldErrors, isProblem, problemCode } from '@/api/workspace-manager/errors';
import { ErrorCode } from '@/api/workspace-manager/types/schema';

const problem = (code: string, details?: unknown[]) =>
  new ApiError('failed', { code, message: `failed: ${code}`, details, status: 422 });

describe('workspace manager errors', () => {
  it('reads a known problem code', () => {
    const error = problem(ErrorCode.ProjectNameTaken);
    expect(problemCode(error)).toBe(ErrorCode.ProjectNameTaken);
    expect(isProblem(error, ErrorCode.ProjectNameTaken)).toBe(true);
  });

  it('ignores codes and errors that are not workspace manager problems', () => {
    expect(problemCode(problem('NOT_A_REAL_CODE'))).toBeUndefined();
    expect(problemCode(new Error('boom'))).toBeUndefined();
  });

  it('uses the problem detail as the message, else the fallback', () => {
    expect(errorMessage(problem(ErrorCode.ProjectNameTaken))).toBe('failed: PROJECT_NAME_TAKEN');
    expect(errorMessage(new Error('boom'), 'fallback')).toBe('fallback');
  });

  it('maps payload, GraphQL and body validation details to form fields', () => {
    const error = problem(ErrorCode.BadUserInput, [
      { code: ErrorCode.ProjectNameTaken, message: 'taken', path: ['input', 'name'] },
      { message: 'too long', location: ['input', 'description'] },
      { msg: 'field required', loc: ['body', 'email'] },
      { code: ErrorCode.Forbidden, message: 'no path' },
    ]);
    expect(fieldErrors(error)).toEqual([
      { name: ['name'], errors: ['taken'] },
      { name: ['description'], errors: ['too long'] },
      { name: ['email'], errors: ['field required'] },
    ]);
  });
});

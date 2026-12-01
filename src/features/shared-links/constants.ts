/** Request header the proxy sets with the requested path and query; server layouts cannot read the URL. */
export const REQUEST_URL_HEADER = 'x-obi-request-url';

export const ForbiddenReason = {
  Workspace: 'workspace',
  PrivateEntity: 'private-entity',
} as const;

export const FORBIDDEN_REASON_PARAM = 'reason';

/* eslint-disable */
import * as types from './graphql';

import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
  'fragment UserErrorFields on UserError {\n  code\n  message\n  path\n}': typeof types.UserErrorFieldsFragmentDoc;
  'query WorkspaceMembership($virtualLabUuid: UUID!, $projectUuid: UUID!, $withProject: Boolean!) {\n  viewer {\n    uuid\n  }\n  virtualLab(uuid: $virtualLabUuid) {\n    uuid\n    ownerId\n    viewerRole\n    course {\n      uuid\n      status\n      startDate\n      endDate\n      lastDropDate\n      creditsPerSeat\n    }\n  }\n  project(uuid: $projectUuid) @include(if: $withProject) {\n    uuid\n    viewerRole\n  }\n}\n\nfragment ViewerMemberships on UserMemberships {\n  groups\n  virtualLabs {\n    virtualLabUuid\n    role\n  }\n  projects {\n    projectUuid\n    virtualLabUuid\n    role\n  }\n}\n\nquery ViewerMemberships {\n  viewer {\n    uuid\n    memberships {\n      ...ViewerMemberships\n    }\n  }\n}': typeof types.WorkspaceMembershipDocument;
};
const documents: Documents = {
  'fragment UserErrorFields on UserError {\n  code\n  message\n  path\n}':
    types.UserErrorFieldsFragmentDoc,
  'query WorkspaceMembership($virtualLabUuid: UUID!, $projectUuid: UUID!, $withProject: Boolean!) {\n  viewer {\n    uuid\n  }\n  virtualLab(uuid: $virtualLabUuid) {\n    uuid\n    ownerId\n    viewerRole\n    course {\n      uuid\n      status\n      startDate\n      endDate\n      lastDropDate\n      creditsPerSeat\n    }\n  }\n  project(uuid: $projectUuid) @include(if: $withProject) {\n    uuid\n    viewerRole\n  }\n}\n\nfragment ViewerMemberships on UserMemberships {\n  groups\n  virtualLabs {\n    virtualLabUuid\n    role\n  }\n  projects {\n    projectUuid\n    virtualLabUuid\n    role\n  }\n}\n\nquery ViewerMemberships {\n  viewer {\n    uuid\n    memberships {\n      ...ViewerMemberships\n    }\n  }\n}':
    types.WorkspaceMembershipDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: 'fragment UserErrorFields on UserError {\n  code\n  message\n  path\n}'
): (typeof documents)['fragment UserErrorFields on UserError {\n  code\n  message\n  path\n}'];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: 'query WorkspaceMembership($virtualLabUuid: UUID!, $projectUuid: UUID!, $withProject: Boolean!) {\n  viewer {\n    uuid\n  }\n  virtualLab(uuid: $virtualLabUuid) {\n    uuid\n    ownerId\n    viewerRole\n    course {\n      uuid\n      status\n      startDate\n      endDate\n      lastDropDate\n      creditsPerSeat\n    }\n  }\n  project(uuid: $projectUuid) @include(if: $withProject) {\n    uuid\n    viewerRole\n  }\n}\n\nfragment ViewerMemberships on UserMemberships {\n  groups\n  virtualLabs {\n    virtualLabUuid\n    role\n  }\n  projects {\n    projectUuid\n    virtualLabUuid\n    role\n  }\n}\n\nquery ViewerMemberships {\n  viewer {\n    uuid\n    memberships {\n      ...ViewerMemberships\n    }\n  }\n}'
): (typeof documents)['query WorkspaceMembership($virtualLabUuid: UUID!, $projectUuid: UUID!, $withProject: Boolean!) {\n  viewer {\n    uuid\n  }\n  virtualLab(uuid: $virtualLabUuid) {\n    uuid\n    ownerId\n    viewerRole\n    course {\n      uuid\n      status\n      startDate\n      endDate\n      lastDropDate\n      creditsPerSeat\n    }\n  }\n  project(uuid: $projectUuid) @include(if: $withProject) {\n    uuid\n    viewerRole\n  }\n}\n\nfragment ViewerMemberships on UserMemberships {\n  groups\n  virtualLabs {\n    virtualLabUuid\n    role\n  }\n  projects {\n    projectUuid\n    virtualLabUuid\n    role\n  }\n}\n\nquery ViewerMemberships {\n  viewer {\n    uuid\n    memberships {\n      ...ViewerMemberships\n    }\n  }\n}'];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> =
  TDocumentNode extends DocumentNode<infer TType, any> ? TType : never;

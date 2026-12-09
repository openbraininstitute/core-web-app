/**
 * Typed documents for the workspace manager GraphQL API.
 *
 * Documents live in `*.graphql` files next to the component or hook that uses them
 * (fragments beside the component that renders them). Each one becomes a typed
 * `…Document` / `…FragmentDoc` export of `src/api/workspace-manager/gql/graphql.ts`,
 * imported by name: a page only bundles the documents it uses (no `graphql()` lookup map).
 *
 * Refresh the schema: `make schema` in workspace-manager, copy its `schema.graphql` over
 * `src/api/workspace-manager/schema.graphql`, then `pnpm codegen`.
 */
import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'src/api/workspace-manager/schema.graphql',
  documents: ['src/**/*.graphql', '!src/api/workspace-manager/schema.graphql'],
  ignoreNoDocuments: true,
  generates: {
    'src/api/workspace-manager/gql/': {
      preset: 'client',
      presetConfig: {
        // Type-level masking: a component reads only its own fragment's fields
        // (`getFragmentData`). No runtime cost, and it works for embedded types (Member,
        // Balance) and in server components alike.
        fragmentMasking: { unmaskFunctionName: 'getFragmentData' },
      },
      config: {
        enumsAsTypes: true, // string unions, no runtime enum objects
        futureProofEnums: false,
        strictScalars: true,
        scalars: {
          UUID: 'string',
          DateTime: 'string',
          // Exact decimal sent as a string; parse with care, never through float math for money.
          Decimal: 'string',
          JSON: 'unknown',
        },
        avoidOptionals: { field: true, inputValue: false, object: true, defaultValue: false },
        nonOptionalTypename: true,
        skipTypeNameForRoot: true,
        useTypeImports: true,
      },
    },
  },
  hooks: { afterAllFileWrite: ['biome format --write'] },
};

export default config;

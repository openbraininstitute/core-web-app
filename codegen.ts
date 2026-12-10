import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'src/api/workspace-manager/schema.graphql',
  documents: 'src/api/workspace-manager/documents/**/*.graphql',
  generates: {
    'src/api/workspace-manager/gql/graphql.ts': {
      plugins: [
        'typescript-operations',
        'typed-document-node',
        './scripts/codegen/enum-dictionaries.cjs',
      ],
      config: {
        typesPrefix: 'T',
        enumType: 'string-literal',
        strictScalars: true,
        scalars: { UUID: 'string', DateTime: 'string', Decimal: 'string', JSON: 'unknown' },
        avoidOptionals: { field: true, inputValue: false, object: true, defaultValue: false },
        nonOptionalTypename: true,
        skipTypeNameForRoot: true,
        useTypeImports: true,
      },
    },
  },
  hooks: { afterAllFileWrite: ['biome check --write'] },
};

export default config;

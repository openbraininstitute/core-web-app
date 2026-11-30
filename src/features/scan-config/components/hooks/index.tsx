import { captureException } from '@sentry/nextjs';
import Ajv, { type AnySchema, type ErrorObject } from 'ajv';
import { useEffect, useMemo } from 'react';

import { log } from '@/utils/logger';

import type { Config } from '@/features/scan-config/types';

export { nextEntryName } from '@/features/scan-config/components/hooks/entry-name';

type TConfigValidator = (config: unknown) => ErrorObject[] | null;

const validators = new WeakMap<object, TConfigValidator>();
const noSchema: TConfigValidator = () => null;

/** Compiles the schema once per schema object; the returned function gives the schema errors of a config, or `null`. */
export function createConfigValidator(schema: AnySchema | null): TConfigValidator {
  if (!schema) return noSchema;
  const cached = validators.get(schema as object);
  if (cached) return cached;

  const ajv = new Ajv({ strictSchema: false, allErrors: true });
  // ObiOne's custom keyword for arrays whose items must increase, e.g. [lower, upper] bounds:
  // JSON Schema has no keyword that compares items with each other. Only numbers are compared,
  // a missing item is reported by the items' own `type`.
  ajv.addKeyword({
    keyword: 'strictly_increasing',
    type: 'array',
    schemaType: 'boolean',
    validate: (enabled: boolean, data: unknown[]) =>
      !enabled ||
      data.every((item, index) => {
        const previous = data[index - 1];
        return typeof item !== 'number' || typeof previous !== 'number' || item > previous;
      }),
  });
  const validate = ajv.compile(schema);
  const validator: TConfigValidator = (config) => {
    validate(config);
    // ajv overwrites `errors` on its next call, so keep a copy
    return validate.errors ? [...validate.errors] : null;
  };
  validators.set(schema as object, validator);
  return validator;
}

/** Reports a saved config that the schema rejects, with the campaign it belongs to. */
export function reportInvalidConfig(
  errors: ErrorObject[],
  {
    initialConfig,
    schema,
    campaignId,
    schemaName,
  }: { initialConfig: Config; schema: AnySchema; campaignId: string; schemaName: string }
) {
  log('error', '[schema validation failed]', { initialConfig, schema }, { errors });
  captureException(new Error('Invalid campaign configuration'), {
    tags: { schemaName },
    extra: { campaignId, errors },
  });
}

/** Schema errors of a saved config, or null; reported once, the caller decides what to show. */
export function useInitialConfigErrors({
  initialConfig,
  schema,
  campaignId,
  schemaName,
}: {
  initialConfig?: Config;
  schema: AnySchema | null;
  campaignId: string;
  schemaName: string;
}) {
  const errors = useMemo(
    () => (initialConfig ? createConfigValidator(schema)(initialConfig) : null),
    [schema, initialConfig]
  );

  useEffect(() => {
    if (!errors || !initialConfig || !schema) return;
    reportInvalidConfig(errors, { initialConfig, schema, campaignId, schemaName });
  }, [errors, initialConfig, schema, campaignId, schemaName]);

  return errors;
}

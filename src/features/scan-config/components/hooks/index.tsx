import { captureException } from '@sentry/nextjs';
import Ajv, { type AnySchema, type ErrorObject } from 'ajv';
import { useMemo } from 'react';

import {
  infoBlockKey,
  withoutInfoErrors,
} from '@/features/scan-config/components/campaign-info/info-block';
import { log } from '@/utils/logger';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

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

const reportedConfigs = new WeakSet<Config>();

/**
 * Reports a saved config the schema rejects. Keyed by the loaded config, so a render that is
 * retried or run twice (StrictMode) reports it once.
 */
export function reportInvalidConfig(
  loadedConfig: Config,
  errors: ErrorObject[],
  { schema, campaignId, schemaName }: { schema: AnySchema; campaignId: string; schemaName: string }
) {
  if (reportedConfigs.has(loadedConfig)) return;
  reportedConfigs.add(loadedConfig);
  log('error', '[schema validation failed]', { initialConfig: loadedConfig, schema }, { errors });
  captureException(new Error('Invalid campaign configuration'), {
    tags: { schemaName },
    extra: { campaignId, errors },
  });
}

/** Schema errors of a saved config but an empty `block_info`, or null. The caller decides what to show and reports it. */
export function useInitialConfigErrors({
  initialConfig,
  schema,
}: {
  initialConfig?: Config;
  schema: ConfigSchema | null;
}) {
  return useMemo(
    () =>
      initialConfig
        ? withoutInfoErrors(createConfigValidator(schema)(initialConfig), infoBlockKey(schema))
        : null,
    [schema, initialConfig]
  );
}

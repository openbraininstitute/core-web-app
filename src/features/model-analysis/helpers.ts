import { capitalize } from 'es-toolkit/compat';

import { EntityTypeDict, type TEntityTypeDict } from '@/api/entitycore/types';
import { AllowedTypes } from '@/features/model-analysis/viewer/asset-viewers/storage';
import { customSorting } from '@/features/model-analysis/viewer/container/hooks/custom-sorting';
import {
  getDocumentation,
  getDocumentationForInputResistance,
} from '@/features/model-analysis/viewer/container/hooks/dictionary';
import { isNumber } from '@/util/type-guards';
import { normalizeString } from '@/util/utils';

import type { TValidationResultNonUndefined } from '@/features/model-analysis/explorer/use-analysis';
import type { FlatValidationResult } from '@/features/model-analysis/viewer/container/hooks';

const ValidationResultName = { Thumbnail: 'thumbnail' } as const;

export function isThumbnailResult({ name }: { name: string }) {
  return normalizeString(name) === ValidationResultName.Thumbnail;
}

/** Result whose presence means an e-model was scored against held-out e-features. */
export const EFEATURE_SCORE_RESULT_NAME = 'E-feature score validation';

export const ValidationVerdict = {
  Passed: 'passed',
  Failed: 'failed',
  NotValidated: 'not validated',
} as const;
export type TValidationVerdict = (typeof ValidationVerdict)[keyof typeof ValidationVerdict];

/**
 * Validation results are append-only: each run registers new results under the same names.
 * Keep only the most recent result for each name.
 */
export function latestResultPerName<T extends { name: string; creation_date?: string }>(
  results: readonly T[]
): T[] {
  const latest = new Map<string, T>();
  for (const result of results) {
    const current = latest.get(result.name);
    if (!current || createdAt(result) > createdAt(current)) latest.set(result.name, result);
  }
  return [...latest.values()];
}

function createdAt({ creation_date: creationDate }: { creation_date?: string }) {
  const time = creationDate ? Date.parse(creationDate) : Number.NaN;
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

const EFEATURE_RESULT_PREFIX = 'E-feature ';

/**
 * Banner verdict over the latest results. For an e-model, every latest result counts, including
 * text-only ones such as the e-feature scores; without an e-feature score result it was never
 * validated, so it is "not validated" (or failed if a result failed), never passed on its analysis
 * figures alone. A run registers its score result first and its per-protocol results right after,
 * so e-feature results older than the latest score belong to earlier runs (e.g. protocols no longer
 * validated) and are ignored. Other entities keep the AND of the cards shown.
 */
export function resolveValidationVerdict(
  latestResults: readonly { name: string; passed: boolean; creation_date?: string }[],
  cards: readonly Pick<FlatValidationResult, 'passed'>[],
  entityType: TEntityTypeDict
): TValidationVerdict {
  let passed = cards.every((card) => card.passed);
  if (entityType === EntityTypeDict.Emodel) {
    const score = latestResults.find(({ name }) => name === EFEATURE_SCORE_RESULT_NAME);
    if (!score) {
      return latestResults.every((result) => result.passed)
        ? ValidationVerdict.NotValidated
        : ValidationVerdict.Failed;
    }
    const scoredAt = createdAt(score);
    passed = latestResults
      .filter(
        (result) => !result.name.startsWith(EFEATURE_RESULT_PREFIX) || createdAt(result) >= scoredAt
      )
      .every((result) => result.passed);
  }
  return passed ? ValidationVerdict.Passed : ValidationVerdict.Failed;
}

export function flattenValidationResults(
  validationResults: TValidationResultNonUndefined,
  inputResistanceInMegaOhms: number | undefined,
  entityType: TEntityTypeDict
): FlatValidationResult[] {
  const output: FlatValidationResult[] = [];
  for (const result of latestResultPerName(validationResults)) {
    const entityId = result.id;
    const resultDescription = result.description?.trim() || undefined;
    for (const asset of result.assets ?? []) {
      const assetId = asset.id;
      const id = `${entityId}/${assetId}`;
      if (isAllowedType(asset.content_type)) {
        output.push({
          id,
          assetId,
          entityId,
          name: resolveCaption(asset.path),
          passed: result.passed,
          asset: {
            path: asset.path,
            type: asset.content_type,
          },
          documentation: getDocumentation(asset.path, entityType),
          resultDescription,
        });
      } else if (isInputResistanceSpecialCase(result.name, asset.path)) {
        output.push({
          id,
          assetId,
          entityId,
          name: 'Input Resistance Validation',
          passed: result.passed,
          documentation: getDocumentationForInputResistance(entityType),
          resultDescription,
          extraVariables: isNumber(inputResistanceInMegaOhms)
            ? {
                Rin: {
                  value: inputResistanceInMegaOhms.toFixed(2),
                  unit: 'MΩ',
                },
              }
            : undefined,
        });
      }
    }
  }
  return output.sort(customSorting);
}

function isAllowedType(type: string) {
  return (AllowedTypes as unknown as string[]).includes(type);
}

function isInputResistanceSpecialCase(name: string, assetPath: string) {
  if (!name.toLowerCase().includes('input resistance validation')) return false;
  if (!assetPath.toLowerCase().includes('inputresistancevalidation')) return false;
  return true;
}

const ACRONYMS = ['AIS', 'BPAP', 'FI', 'IV'];

function resolveCaption(assetPath: string) {
  const prefix = assetPath.split('.')[0];
  return prefix
    .split('_')
    .map((item) => {
      const text = capitalize(item);
      const upperCaseText = text.toUpperCase();
      if (upperCaseText === 'ZOOMED') return '(zoomed)';

      return ACRONYMS.includes(upperCaseText) ? upperCaseText : text;
    })
    .join(' ');
}

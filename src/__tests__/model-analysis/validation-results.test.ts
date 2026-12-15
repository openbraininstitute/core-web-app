import { describe, expect, it } from 'vitest';

import { EntityTypeDict } from '@/api/entitycore/types';
import {
  EFEATURE_SCORE_RESULT_NAME,
  flattenValidationResults,
  isThumbnailResult,
  latestResultPerName,
  resolveValidationVerdict,
  ValidationVerdict,
} from '@/features/model-analysis/helpers';
import { getDocumentation } from '@/features/model-analysis/viewer/container/hooks/dictionary';

import type { TValidationResultNonUndefined } from '@/features/model-analysis/explorer/use-analysis';

const PDF = 'application/pdf';

type TFixtureAsset = { id: string; path: string; content_type: string };

function makeResult(
  id: string,
  name: string,
  assets: TFixtureAsset[],
  description?: string
): TValidationResultNonUndefined[number] {
  return {
    id,
    name,
    description,
    passed: true,
    assets,
    error: null,
  } as unknown as TValidationResultNonUndefined[number];
}

const DESCRIPTION =
  'Injects into the soma: 2000 ms at 0.2 nA. Passes if the eFEL feature Spikecount is greater than 0.';

describe('isThumbnailResult', () => {
  it('matches the thumbnail by name, ignoring case and surrounding spaces', () => {
    expect(isThumbnailResult({ name: 'thumbnail' })).toBe(true);
    expect(isThumbnailResult({ name: ' Thumbnail ' })).toBe(true);
  });

  it('keeps other results', () => {
    expect(isThumbnailResult({ name: 'spiking' })).toBe(false);
    expect(isThumbnailResult({ name: 'thumbnail_zoomed' })).toBe(false);
  });
});

describe('flattenValidationResults', () => {
  it('puts the description on every card of a result with several figures', () => {
    const ais = makeResult(
      'r1',
      'AIS spiking',
      [
        { id: 'a1', path: 'ais_spiking.pdf', content_type: PDF },
        { id: 'a2', path: 'ais_spiking_zoomed.pdf', content_type: PDF },
      ],
      DESCRIPTION
    );

    const cards = flattenValidationResults([ais], undefined, EntityTypeDict.Memodel);

    expect(cards).toHaveLength(2);
    expect(cards.map((card) => card.resultDescription)).toEqual([DESCRIPTION, DESCRIPTION]);
  });

  it('puts the description on the Input Resistance card next to the Rin value', () => {
    const rin = makeResult(
      'r2',
      'Memodel input resistance validation',
      [{ id: 'a3', path: 'inputresistancevalidation.json', content_type: 'application/json' }],
      `  ${DESCRIPTION}  `
    );

    const [card] = flattenValidationResults([rin], 142.314, EntityTypeDict.Memodel);

    expect(card.name).toBe('Input Resistance Validation');
    expect(card.resultDescription).toBe(DESCRIPTION);
    expect(card.extraVariables).toEqual({ Rin: { value: '142.31', unit: 'MΩ' } });
  });

  it.each([
    ['empty', ''],
    ['whitespace-only', '   '],
    ['missing', undefined],
  ])('falls back to the fixed text when the description is %s', (_, description) => {
    const spiking = makeResult(
      'r3',
      'Spiking',
      [{ id: 'a4', path: 'spiking.pdf', content_type: PDF }],
      description
    );

    const [card] = flattenValidationResults([spiking], undefined, EntityTypeDict.Memodel);

    expect(card.resultDescription).toBeUndefined();
    expect(card.documentation).toEqual(getDocumentation('spiking.pdf', EntityTypeDict.Memodel));
    expect(card.documentation).toBeDefined();
  });

  it('keeps the description of a figure that has no fixed text', () => {
    const rebound = makeResult(
      'r4',
      'Rebound burst',
      [{ id: 'a5', path: 'rebound_burst_hold-65mV.pdf', content_type: PDF }],
      DESCRIPTION
    );

    const [card] = flattenValidationResults([rebound], undefined, EntityTypeDict.Memodel);

    expect(card.documentation).toBeUndefined();
    expect(card.resultDescription).toBe(DESCRIPTION);
  });
});

function run(id: string, name: string, creationDate: string, passed = true) {
  return { id, name, creation_date: creationDate, passed };
}

describe('latestResultPerName', () => {
  it('keeps the most recent result for each name', () => {
    const results = [
      run('old', EFEATURE_SCORE_RESULT_NAME, '2026-12-01T10:00:00Z', false),
      run('figures', 'analysis_figures', '2026-12-01T10:00:00Z'),
      run('new', EFEATURE_SCORE_RESULT_NAME, '2026-12-14T10:00:00Z'),
    ];

    expect(latestResultPerName(results).map(({ id }) => id)).toEqual(['new', 'figures']);
  });

  it('keeps the first result when dates are missing', () => {
    const first = makeResult('a', 'Spiking', []);
    const second = makeResult('b', 'Spiking', []);

    expect(latestResultPerName([first, second])).toEqual([first]);
  });

  it('shows only the latest run in the cards', () => {
    const older = {
      ...makeResult('r1', 'Spiking', [{ id: 'a1', path: 'spiking.pdf', content_type: PDF }]),
      creation_date: '2026-12-01T10:00:00Z',
      passed: false,
    };
    const newer = {
      ...makeResult('r2', 'Spiking', [{ id: 'a2', path: 'spiking.pdf', content_type: PDF }]),
      creation_date: '2026-12-14T10:00:00Z',
    };

    const cards = flattenValidationResults([older, newer], undefined, EntityTypeDict.Memodel);

    expect(cards.map(({ entityId, passed }) => [entityId, passed])).toEqual([['r2', true]]);
  });
});

describe('resolveValidationVerdict', () => {
  const score = run('s', EFEATURE_SCORE_RESULT_NAME, '2026-12-14T10:00:00Z');
  const figures = run('f', 'analysis_figures', '2026-12-14T10:00:00Z');

  it('is not validated for an e-model without an e-feature score result', () => {
    expect(resolveValidationVerdict([figures], [{ passed: true }], EntityTypeDict.Emodel)).toBe(
      ValidationVerdict.NotValidated
    );
  });

  it('fails an e-model without an e-feature score result when a result failed', () => {
    const failedFigures = { ...figures, passed: false };

    expect(
      resolveValidationVerdict([failedFigures], [{ passed: false }], EntityTypeDict.Emodel)
    ).toBe(ValidationVerdict.Failed);
  });

  it.each([
    [true, ValidationVerdict.Passed],
    [false, ValidationVerdict.Failed],
  ])('follows a text-only e-feature score result (passed=%s)', (scorePassed, expected) => {
    const textOnlyScore = { ...score, passed: scorePassed };

    expect(
      resolveValidationVerdict([textOnlyScore, figures], [{ passed: true }], EntityTypeDict.Emodel)
    ).toBe(expected);
  });

  it('ignores e-feature results from earlier runs', () => {
    const staleProtocol = run(
      'p',
      'E-feature validation: IDrest_150',
      '2026-12-01T10:00:01Z',
      false
    );
    const currentProtocol = run(
      'q',
      'E-feature validation: APWaveform_200',
      '2026-12-14T10:00:01Z'
    );
    const olderFigures = run('g', 'analysis_figures', '2026-12-01T09:00:00Z');

    expect(
      resolveValidationVerdict(
        [score, currentProtocol, staleProtocol, olderFigures],
        [{ passed: true }],
        EntityTypeDict.Emodel
      )
    ).toBe(ValidationVerdict.Passed);
    expect(
      resolveValidationVerdict(
        [score, { ...currentProtocol, passed: false }, staleProtocol],
        [{ passed: true }],
        EntityTypeDict.Emodel
      )
    ).toBe(ValidationVerdict.Failed);
  });

  it('keeps the AND of the cards for other entities', () => {
    const textOnly = run('t', 'Memodel input resistance', '2026-12-14T10:00:00Z', false);

    expect(
      resolveValidationVerdict([textOnly, figures], [{ passed: true }], EntityTypeDict.Memodel)
    ).toBe(ValidationVerdict.Passed);
    expect(resolveValidationVerdict([figures], [{ passed: false }], EntityTypeDict.Memodel)).toBe(
      ValidationVerdict.Failed
    );
  });
});

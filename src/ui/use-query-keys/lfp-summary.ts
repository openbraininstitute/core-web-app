import type { TLfpSummarySource } from '@/api/small-scale-simulator/simulation-result/lfp-summary';

const prefix = 'lfp-summary';

const part = (
  { resultId, assetId }: TLfpSummarySource,
  kind: string,
  ...rest: readonly unknown[]
) => [prefix, kind, resultId, assetId, ...rest];

export const keyBuilderLfpSummary = {
  part,
  status: (source: TLfpSummarySource) => part(source, 'status'),
  data: (source: TLfpSummarySource, sha256?: string) => part(source, 'data', sha256),
};

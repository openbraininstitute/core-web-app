const prefix = 'skeletonized-morphology';

type TScope = { morphologyId: string; virtualLabId?: string; projectId?: string };

export const keyBuilderSkeletonizedMorphology = {
  packStatus: ({ morphologyId, virtualLabId, projectId }: TScope) => [
    `${prefix}/pack-status`,
    { morphologyId, virtualLabId, projectId },
  ],
  morphology: ({ sha256, ...scope }: TScope & { sha256: string }) => [
    `${prefix}/morphology`,
    { ...scope, sha256 },
  ],
  /** The morphologies a skeletonization run generated. */
  generated: ({
    morphologyIds,
    virtualLabId,
    projectId,
  }: {
    morphologyIds: string[];
    virtualLabId?: string;
    projectId?: string;
  }) => [`${prefix}/generated`, { morphologyIds, virtualLabId, projectId }],
};

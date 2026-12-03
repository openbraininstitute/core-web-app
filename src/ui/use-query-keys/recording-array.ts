const prefix = 'recording-array';
export const keyBuilderRecordingArray = {
  locations: ({
    virtualLabId,
    projectId,
    arrayId,
  }: {
    virtualLabId: string;
    projectId: string;
    arrayId: string;
  }) => [`${prefix}/locations`, { virtualLabId, projectId, arrayId }],
};

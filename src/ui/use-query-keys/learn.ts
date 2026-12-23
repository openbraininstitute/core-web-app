const prefix = 'learn';

export const keyBuilderLearn = {
  walkthroughPdf: (walkthroughId: string) =>
    [`${prefix}/walkthrough-pdf`, { walkthroughId }] as const,
};

export const CreditsAction = {
  Transfer: {
    key: 'transfer',
    label: 'Transfer credits between your virtual lab and projects.',
  },
  Buy: {
    key: 'buy',
    label: 'Buy credits for your virtual lab and projects.',
  },
  Selection: {
    key: 'selection',
    label: 'Buy or transfer credits for your virtual lab and projects.',
  },
} as const;

export type TCreditsAction = (typeof CreditsAction)[keyof typeof CreditsAction]['key'];
export type TCreditsFlowAction = Exclude<TCreditsAction, typeof CreditsAction.Selection.key>;

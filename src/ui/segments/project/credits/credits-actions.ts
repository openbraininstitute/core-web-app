/**
 * @file What you can do with credits: buy them, transfer them, or choose between the two.
 *
 * This file has only names and texts, no screen. The "low credits" message needs a name from here
 * on other pages, and this way it does not load the whole credits dialog to get it.
 *
 * @example
 * CreditsAction.Buy.key; // 'buy'
 * CreditsAction.Buy.label; // 'Buy credits for your virtual lab and projects.'
 */

/**
 * What the credits dialog can do, and the text shown for it. Apart from the dialog, so that the
 * notice for low credits can name an action without loading it.
 */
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

/** The `key` of a `CreditsAction`. */
export type TCreditsAction = (typeof CreditsAction)[keyof typeof CreditsAction]['key'];
/** An action that moves credits, so not the choice between the two. */
export type TCreditsFlowAction = Exclude<TCreditsAction, typeof CreditsAction.Selection.key>;

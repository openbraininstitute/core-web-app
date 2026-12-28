/**
 * @file The words our tables show, like "No entities to show" when a table is empty.
 *
 * They are in a file of their own, so a page can use them without loading AG Grid.
 *
 * @example
 * dataGridLocaleText('No circuits yet').noRowsToShow; // 'No circuits yet'
 * dataGridLocaleText().noRowsToShow; // 'No entities to show'
 */

/** AG's built-in strings are Title Case; the app writes UI copy in sentence case. */
export const DATA_GRID_LOCALE_TEXT = {
  noRowsToShow: 'No entities to show',
} as const;

/** The grid's texts, with `noRowsText` in place of the usual message for an empty grid. */
export function dataGridLocaleText(noRowsText?: string) {
  return noRowsText
    ? { ...DATA_GRID_LOCALE_TEXT, noRowsToShow: noRowsText }
    : DATA_GRID_LOCALE_TEXT;
}

/**
 * @file The name of one special header. It means: "send me the page without its data".
 *
 * Our server puts the first data inside the page. With this header it does not, and the browser
 * asks for the data itself. The walkthrough tool uses it, so each run starts like a new user, with
 * no saved species.
 *
 * @example
 * await fetch(pageUrl, { headers: { [NO_FIRST_DATA_HEADER]: '1' } });
 */

/** A page asked for with this header comes without first data: the browser asks for all of it. */
export const NO_FIRST_DATA_HEADER = 'x-obi-no-first-data';

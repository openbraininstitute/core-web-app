/** A link to one tab of the current page; other params are left out, as a tab switch does. */
export const tabHref = (pathname: string, tab: string, params: Record<string, string> = {}) =>
  `${pathname}?${new URLSearchParams({ tab, ...params })}`;

'use client';

import useBreakpoint from 'use-breakpoint';

export const useDefaultBreakpoint = () => {
  const BREAKPOINTS = { mobile: 0, l: 768, xl: 1280 };
  const { breakpoint } = useBreakpoint(BREAKPOINTS, 'l');

  return breakpoint;
};

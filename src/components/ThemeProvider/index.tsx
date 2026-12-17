import { useSetAtom } from 'jotai';
import { type ReactNode, Suspense, useEffect } from 'react';

import useTheme from '@/hooks/theme';
import { initializeTheme, themeAtom } from '@/state/theme';

function Theme() {
  const setTheme = useSetAtom(themeAtom);

  // Initialize theme from OS preference on mount
  useEffect(() => {
    const initialTheme = initializeTheme();
    setTheme(initialTheme);
  }, [setTheme]);

  useTheme();
  return null;
}

/** A leaf in its own boundary, so the `usePathname()` in `useTheme` does not hold the page out of the static shell. */
export default function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <Theme />
      </Suspense>
      {children}
    </>
  );
}

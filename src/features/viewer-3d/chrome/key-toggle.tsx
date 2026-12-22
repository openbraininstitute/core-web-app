import { RiArrowDownSLine } from '@remixicon/react';

import { panelStyle } from '@/features/scan-config/components/color-by/contrast';
import { cn } from '@/utils/css-class';

import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';

import styles from '@/features/scan-config/components/color-by/chrome-animations.module.css';

/** The round button beside "Colour by" that shows and hides the key under it. */
export function KeyToggle({
  open,
  onToggle,
  label,
  theme,
}: {
  open: boolean;
  onToggle(): void;
  /** What the key lists: "neurite colours". */
  label: string;
  theme: ViewerTheme;
}) {
  return (
    <button
      type="button"
      aria-label={`${open ? 'Hide' : 'Show'} ${label}`}
      aria-expanded={open}
      onClick={onToggle}
      style={panelStyle(theme)}
      className={cn(
        styles.legendToggle,
        'ml-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full backdrop-blur-sm transition-colors hover:brightness-110 focus-visible:outline-none'
      )}
    >
      <RiArrowDownSLine
        className={cn(styles.chevronIcon, 'size-4', open && styles.chevronIconOpen)}
      />
    </button>
  );
}

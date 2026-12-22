import { ColorPicker } from 'antd';
import { useState } from 'react';

import { useChromeDismiss } from '@/features/scan-config/components/color-by/chrome-menu';
import { cn } from '@/utils/css-class';
import { fullscreenPopupContainer } from '@/utils/fullscreen';

/** A round swatch that opens the circuit legend's colour picker. */
export function ColorSwatch({
  label,
  color,
  faded,
  onChange,
}: {
  label: string;
  color: string;
  faded: boolean;
  onChange(color: string): void;
}) {
  const [open, setOpen] = useState(false);
  // antd closes the picker on any other press outside it.
  useChromeDismiss(open, () => setOpen(false));

  // Mounted while closed too: a button swapped for the picker's would lose the keyboard focus.
  return (
    <ColorPicker
      value={color}
      size="small"
      placement="bottomLeft"
      arrow={false}
      disabledAlpha
      open={open}
      getPopupContainer={fullscreenPopupContainer}
      onOpenChange={setOpen}
      onChange={(c) => {
        const hex = c.toHexString();
        // Dragged past its edge, the picker sends the colour it already has.
        if (hex !== color) onChange(hex);
      }}
    >
      <button
        type="button"
        aria-label={`Change the colour of the ${label.toLowerCase()}`}
        className={cn('size-3 shrink-0 rounded-full ring-1 ring-black/10', faded && 'opacity-40')}
        style={{ backgroundColor: color }}
      />
    </ColorPicker>
  );
}

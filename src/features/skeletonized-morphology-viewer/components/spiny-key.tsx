import { useState } from 'react';

import { GIZMO_SIZE } from '@/features/viewer-3d/chrome/axes-gizmo';
import { KeyToggle } from '@/features/viewer-3d/chrome/key-toggle';
import { PillMenu } from '@/features/viewer-3d/chrome/pill-menu';
import { PillOption } from '@/features/viewer-3d/chrome/pill-option';

import { ColourBy } from '../helpers';
import { KeyPanel } from './key-panel';
import { HelpButton } from './menu-rows';

import type { TColourBy, TSpinyKeyProps } from '../types';

const OPTIONS: { value: TColourBy; label: string; detail: string }[] = [
  { value: ColourBy.Type, label: 'Neurite type', detail: 'Axon, basal and apical dendrites' },
  { value: ColourBy.Arbor, label: 'Arbor', detail: 'One colour per arbor, as in the list' },
  { value: ColourBy.SpineType, label: 'Spine type', detail: 'The neurites go grey' },
];

/** "Colour by Neurite type ▾", and under it the key, which the round button beside it hides. */
export function SpinyKey(props: TSpinyKeyProps) {
  const { colourBy, onColourBy, theme } = props;
  const [open, setOpen] = useState(true);
  /** As chosen, until the colouring changes; else open where the types are what is coloured. */
  const [typesOpen, setTypesOpen] = useState<boolean | null>(null);
  const label = OPTIONS.find((o) => o.value === colourBy)?.label ?? colourBy;

  return (
    // Down to the axes at most: in a short view the key scrolls rather than run under them.
    <div
      className="pointer-events-auto absolute top-3 right-3 flex flex-col items-end gap-2"
      style={{ maxHeight: `calc(100% - ${GIZMO_SIZE}px - 2rem)` }}
    >
      <div className="flex items-center gap-1">
        <PillMenu
          title="Colour by"
          value={label}
          testId="spiny-colour-by"
          theme={theme}
          reason={null}
          help={<HelpButton topic="colour-by" title="Colour by" />}
        >
          {(close) => (
            <ul>
              {OPTIONS.map((o) => (
                <PillOption
                  key={o.value}
                  label={o.label}
                  detail={o.detail}
                  selected={o.value === colourBy}
                  theme={theme}
                  onClick={() => {
                    if (o.value !== colourBy) setTypesOpen(null);
                    onColourBy(o.value);
                    close();
                  }}
                />
              ))}
            </ul>
          )}
        </PillMenu>
        <KeyToggle
          open={open}
          onToggle={() => setOpen(!open)}
          label="what is drawn"
          theme={theme}
        />
      </div>
      {open && (
        <KeyPanel
          {...props}
          typesOpen={typesOpen ?? colourBy === ColourBy.SpineType}
          onTypesOpen={setTypesOpen}
        />
      )}
    </div>
  );
}

import { RiArrowDownSLine, RiEyeLine, RiEyeOffLine, RiResetLeftLine } from '@remixicon/react';
import { useState } from 'react';

import { MeshColorOptions } from '@/features/entities/em-cell-mesh/viewer/chrome/mesh-color-menu';
import { surfaceColor } from '@/features/entities/em-cell-mesh/viewer/mesh-color';
import {
  useChromeDismiss,
  ViewerSwitch,
} from '@/features/scan-config/components/color-by/chrome-menu';
import { panelStyle } from '@/features/scan-config/components/color-by/contrast';
import { ColorDot } from '@/features/viewer-3d/chrome/color-dot';
import { ColorSwatch } from '@/features/viewer-3d/chrome/color-swatch';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/molecules/popover';
import { cn } from '@/utils/css-class';

import { spineSwatch } from '../engine/paint';
import {
  arborColour,
  arborShown,
  ColourBy,
  DEFAULT_MESH_COLOR,
  DOT_COLORS,
  formatInt,
  NEURITE_LABELS,
  PaintedKind,
  spineTypeCounts,
  toggleArbor,
  toggleType,
  typeShown,
} from '../helpers';
import { HelpButton } from './menu-rows';

import type { ReactNode } from 'react';
import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';
import type { TSpinyKeyProps } from '../types';

import styles from '@/features/scan-config/components/color-by/chrome-animations.module.css';

const ICON_BUTTON =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-current/10 focus-visible:outline-none';

const toggled = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/** A row of the key: a label, what it is drawn in where that has one colour, and an eye that hides it. */
function Entry({
  label,
  colour,
  dot,
  onColour,
  shown,
  onToggle,
  extra,
}: {
  label: string;
  colour?: string;
  /** Instead of the colour's. */
  dot?: ReactNode;
  /** Picks another colour. */
  onColour?: (colour: string) => void;
  shown: boolean;
  onToggle?: () => void;
  extra?: ReactNode;
}) {
  const Eye = shown ? RiEyeLine : RiEyeOffLine;
  return (
    <li className="flex min-h-6 items-center gap-2">
      {colour && onColour ? (
        <ColorSwatch
          label={label}
          color={colour}
          faded={!shown}
          onChange={(next) => next !== colour && onColour(next)}
        />
      ) : (
        (dot ?? (colour && <ColorDot color={colour} />))
      )}
      <span className={cn('mr-auto font-medium', !shown && 'opacity-50')}>{label}</span>
      {extra}
      {onToggle && (
        <button
          type="button"
          aria-label={`${shown ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-pressed={!shown}
          onClick={onToggle}
          className={ICON_BUTTON}
        >
          <Eye className="size-3.5" />
        </button>
      )}
    </li>
  );
}

/** The EM mesh's colour, as a dot that opens the EM viewer's colours. */
function MeshColorDot({
  value,
  onChange,
  dark,
  theme,
}: {
  value: string;
  onChange(value: string): void;
  dark: boolean;
  theme: ViewerTheme;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useChromeDismiss(open, close);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label="Change the colour of the EM mesh"
        data-testid="spiny-mesh-color"
        className="size-3 shrink-0 rounded-full ring-1 ring-black/10"
        style={{ background: surfaceColor(value)[dark ? 'dark' : 'light'] }}
      />
      <PopoverContent
        side="left"
        align="start"
        sideOffset={14}
        style={panelStyle(theme)}
        className="w-44 rounded-xl border-gray-100 p-1 shadow-xl backdrop-blur-xl"
      >
        <MeshColorOptions
          value={value}
          onChange={onChange}
          dark={dark}
          theme={theme}
          onDone={close}
        />
      </PopoverContent>
    </Popover>
  );
}

function SpineEntries({
  morphology,
  colourBy,
  colours: { palette, setColour },
  visibility,
  onVisibility,
  settings,
  update,
  open,
  onOpen,
}: Pick<
  TSpinyKeyProps,
  'morphology' | 'colourBy' | 'colours' | 'visibility' | 'onVisibility' | 'settings' | 'update'
> & { open: boolean; onOpen(open: boolean): void }) {
  const { analysis, index } = morphology;
  const types = spineTypeCounts(index.typeNames, analysis.totals, palette).map((type) => ({
    ...type,
    t: index.typeNames.indexOf(type.name),
  }));
  return (
    <>
      <Entry
        label="Spines"
        dot={<ColorDot color={spineSwatch(analysis, index.typeNames, colourBy, palette)} />}
        shown={settings.spinesShown}
        onToggle={() => update({ spinesShown: !settings.spinesShown })}
        extra={
          <>
            <span className="tabular-nums opacity-70">{formatInt(index.spines)}</span>
            {types.length > 0 && (
              <button
                type="button"
                aria-label={open ? 'Hide the spine types' : 'Show the spine types'}
                aria-expanded={open}
                onClick={() => onOpen(!open)}
                className={cn(ICON_BUTTON, '-mx-1')}
              >
                <RiArrowDownSLine
                  className={cn('size-4 transition-transform', open && 'rotate-180')}
                />
              </button>
            )}
          </>
        }
      />
      {open && (
        <li>
          <ul className="flex flex-col gap-0.5 pl-5" data-testid="spiny-key-spine-types">
            {types.map(({ name, t, count, colour }) => (
              <Entry
                key={name}
                label={name}
                colour={colourBy === ColourBy.SpineType ? colour : undefined}
                onColour={(next) => setColour({ kind: PaintedKind.SpineType, name }, next)}
                shown={!visibility.hiddenSpineTypes.includes(t)}
                onToggle={() =>
                  onVisibility((v) => ({ ...v, hiddenSpineTypes: toggled(v.hiddenSpineTypes, t) }))
                }
                extra={<span className="tabular-nums opacity-70">{formatInt(count)}</span>}
              />
            ))}
          </ul>
        </li>
      )}
    </>
  );
}

function NeuriteEntries({
  morphology: { analysis },
  colourBy,
  colours: { palette, setColour },
  visibility,
  onVisibility,
}: Pick<TSpinyKeyProps, 'morphology' | 'colourBy' | 'colours' | 'visibility' | 'onVisibility'>) {
  if (colourBy === ColourBy.Arbor) {
    return analysis.arbors.map((a) => (
      <Entry
        key={a.index}
        label={a.name}
        colour={arborColour(a, colourBy, palette)}
        onColour={(colour) => setColour({ kind: PaintedKind.Arbor, index: a.index }, colour)}
        shown={arborShown(visibility, a)}
        onToggle={() => onVisibility((v) => toggleArbor(v, analysis.arbors, a))}
      />
    ));
  }
  const types = [...new Set(analysis.arbors.map((a) => a.type))].sort();
  return types.map((type) => (
    <Entry
      key={type}
      label={NEURITE_LABELS[type] ?? `Type ${type}`}
      colour={arborColour({ index: 0, type }, colourBy, palette)}
      onColour={
        colourBy === ColourBy.Type
          ? (colour) => setColour({ kind: PaintedKind.Neurite, type }, colour)
          : undefined
      }
      shown={typeShown(visibility, analysis.arbors, type)}
      onToggle={() => onVisibility((v) => toggleType(v, analysis.arbors, type))}
    />
  ));
}

/** The key: what is drawn, each with its colour, which a click changes, and an eye. */
export function KeyPanel(
  props: TSpinyKeyProps & { typesOpen: boolean; onTypesOpen(open: boolean): void }
) {
  const { colourBy, colours, visibility, onVisibility, settings, update, meshAvailable, theme } =
    props;
  const { palette, setColour } = colours;
  const meshPicked = settings.meshColor !== DEFAULT_MESH_COLOR;
  const reset = () => {
    colours.reset();
    update({ meshColor: DEFAULT_MESH_COLOR });
  };
  return (
    <aside
      aria-label="What is drawn"
      data-testid="spiny-key"
      className={cn(
        styles.panelReveal,
        'secondary-scrollbar flex min-h-0 w-60 flex-col gap-1.5 overflow-y-auto rounded-xl p-2.5 text-xs backdrop-blur-3xl'
      )}
      style={panelStyle(theme)}
    >
      <div className="flex items-center" data-help-anchor>
        <span className="font-medium">{colourBy === ColourBy.Arbor ? 'Arbors' : 'Neurites'}</span>
        <HelpButton topic="key" title="What is drawn" />
      </div>
      <ul className="flex flex-col gap-0.5">
        <NeuriteEntries {...props} />
        <Entry
          label="Soma"
          colour={palette.soma}
          onColour={(colour) => setColour({ kind: PaintedKind.Soma }, colour)}
          shown={settings.somaShown}
          onToggle={() => update({ somaShown: !settings.somaShown })}
        />
        <SpineEntries {...props} open={props.typesOpen} onOpen={props.onTypesOpen} />
        {meshAvailable && (
          <Entry
            label="EM mesh"
            dot={
              <MeshColorDot
                value={settings.meshColor}
                onChange={(meshColor) => update({ meshColor })}
                dark={settings.dark}
                theme={theme}
              />
            }
            shown={settings.meshShown}
            onToggle={() => update({ meshShown: !settings.meshShown })}
          />
        )}
        {settings.centreDots && (
          <Entry label="Spine centre positions" colour={DOT_COLORS.centre} shown />
        )}
        {settings.surfaceDots && (
          <Entry label="Spine surface positions" colour={DOT_COLORS.surface} shown />
        )}
      </ul>
      <div className="flex items-center justify-between">
        <span className="font-medium">Selected arbor only</span>
        <ViewerSwitch
          label="Selected arbor only"
          testId="spiny-only-selected"
          checked={visibility.onlySelected}
          onChange={(onlySelected) => onVisibility((v) => ({ ...v, onlySelected }))}
        />
      </div>
      <div className="flex items-center" data-help-anchor>
        <button
          type="button"
          onClick={reset}
          disabled={!colours.picked && !meshPicked}
          className="inline-flex items-center gap-1 font-medium enabled:hover:underline disabled:opacity-40"
        >
          <RiResetLeftLine className="size-3.5" />
          Reset colours
        </button>
        <HelpButton topic="reset-colours" title="Reset colours" />
      </div>
    </aside>
  );
}

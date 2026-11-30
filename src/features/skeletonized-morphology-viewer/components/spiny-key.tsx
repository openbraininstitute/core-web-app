import { RiEyeLine, RiEyeOffLine } from '@remixicon/react';

import { MESH_COLORS } from '@/features/entities/em-cell-mesh/viewer/mesh-color';
import { panelStyle } from '@/features/scan-config/components/color-by/contrast';
import { ColorDot } from '@/features/viewer-3d/chrome/color-dot';
import { PillMenu } from '@/features/viewer-3d/chrome/pill-menu';
import { PillOption } from '@/features/viewer-3d/chrome/pill-option';
import { cn } from '@/utils/css-class';

import {
  arborColour,
  arborShown,
  ColourBy,
  DOT_COLORS,
  formatInt,
  NEURITE_LABELS,
  OTHER_SPINE_TYPE,
  SOMA_COLOR,
  SPINE_TYPE_COLORS,
  toggleArbor,
  toggleType,
  typeShown,
} from '../helpers';
import { HelpButton } from './menu-rows';

import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';
import type {
  TColourBy,
  TSpinyMorphology,
  TUpdateViewSettings,
  TViewSettings,
  TVisibility,
} from '../types';

const OPTIONS: { value: TColourBy; label: string; detail: string }[] = [
  { value: ColourBy.Type, label: 'Neurite type', detail: 'Axon, basal and apical dendrites' },
  { value: ColourBy.Arbor, label: 'Arbor', detail: 'One colour per arbor, as in the list' },
  { value: ColourBy.SpineType, label: 'Spine type', detail: 'The neurites go grey' },
];

const ICON_BUTTON =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-current/10 focus-visible:outline-none';

const toggled = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/** A row of the key: a swatch, a label, and an eye that hides what it names. */
function Entry({
  label,
  swatch,
  shown,
  onToggle,
  extra,
}: {
  label: ReactNode;
  swatch: string | null;
  shown: boolean;
  onToggle?: () => void;
  extra?: ReactNode;
}) {
  const Eye = shown ? RiEyeLine : RiEyeOffLine;
  return (
    <li className="flex min-h-6 items-center gap-2">
      {swatch ? (
        <ColorDot color={swatch} />
      ) : (
        <span aria-hidden className="size-3 shrink-0 rounded-full ring-1 ring-current opacity-25" />
      )}
      <span className={cn('mr-auto font-medium', !shown && 'opacity-50')}>{label}</span>
      {extra}
      {onToggle && (
        <button
          type="button"
          aria-label={`${shown ? 'Hide' : 'Show'} ${typeof label === 'string' ? label.toLowerCase() : 'it'}`}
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

/** "Colour by Neurite type ▾", and under it the key: what is drawn, each with its colour and an eye. */
export function SpinyKey({
  morphology,
  colourBy,
  onColourBy,
  visibility,
  onVisibility,
  settings,
  update,
  meshAvailable,
  theme,
}: {
  morphology: TSpinyMorphology;
  colourBy: TColourBy;
  onColourBy(colourBy: TColourBy): void;
  visibility: TVisibility;
  onVisibility: Dispatch<SetStateAction<TVisibility>>;
  settings: TViewSettings;
  update: TUpdateViewSettings;
  meshAvailable: boolean;
  theme: ViewerTheme;
}) {
  const { analysis, index } = morphology;
  const label = OPTIONS.find((o) => o.value === colourBy)?.label ?? colourBy;
  const types = [...new Set(analysis.arbors.map((a) => a.type))].sort();
  const side = settings.dark ? 'dark' : 'light';
  const typeCounts = index.typeNames
    .map((name, t) => ({ name, t, count: analysis.totals.spineTypes[t] ?? 0 }))
    .filter((e) => e.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <div className="flex h-full min-h-0 flex-col items-end gap-2">
      <div className="pointer-events-auto">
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
                    onColourBy(o.value);
                    close();
                  }}
                />
              ))}
            </ul>
          )}
        </PillMenu>
      </div>
      <aside
        aria-label="What is drawn"
        data-testid="spiny-key"
        className="pointer-events-auto flex min-h-0 w-60 flex-col gap-2 overflow-y-auto rounded-xl p-2.5 text-xs backdrop-blur-3xl"
        style={panelStyle(theme)}
      >
        <div className="flex items-center" data-help-anchor>
          <span className="font-medium">{colourBy === ColourBy.Arbor ? 'Arbors' : 'Neurites'}</span>
          <HelpButton topic="key" title="What is drawn" />
        </div>
        <ul className="flex flex-col gap-0.5">
          {colourBy === ColourBy.Arbor
            ? analysis.arbors.map((a) => (
                <Entry
                  key={a.index}
                  label={a.name}
                  swatch={arborColour(a, colourBy)}
                  shown={arborShown(visibility, a)}
                  onToggle={() => onVisibility((v) => toggleArbor(v, analysis.arbors, a))}
                />
              ))
            : types.map((type) => (
                <Entry
                  key={type}
                  label={NEURITE_LABELS[type] ?? `Type ${type}`}
                  swatch={
                    colourBy === ColourBy.Type ? arborColour({ index: 0, type }, colourBy) : null
                  }
                  shown={typeShown(visibility, analysis.arbors, type)}
                  onToggle={() => onVisibility((v) => toggleType(v, analysis.arbors, type))}
                />
              ))}
          <Entry
            label="Soma"
            swatch={SOMA_COLOR}
            shown={settings.somaShown}
            onToggle={() => update({ somaShown: !settings.somaShown })}
          />
          <Entry
            label="Spines"
            swatch={null}
            shown={settings.spinesShown}
            onToggle={() => update({ spinesShown: !settings.spinesShown })}
            extra={<span className="tabular-nums opacity-70">{formatInt(index.spines)}</span>}
          />
        </ul>
        <ul className="flex flex-col gap-0.5 pl-4">
          {typeCounts.map(({ name, t, count }) => (
            <Entry
              key={name}
              label={name}
              swatch={
                colourBy === ColourBy.SpineType
                  ? (SPINE_TYPE_COLORS[name] ?? OTHER_SPINE_TYPE)
                  : null
              }
              shown={!visibility.hiddenSpineTypes.includes(t)}
              onToggle={() =>
                onVisibility((v) => ({ ...v, hiddenSpineTypes: toggled(v.hiddenSpineTypes, t) }))
              }
              extra={<span className="tabular-nums opacity-70">{formatInt(count)}</span>}
            />
          ))}
        </ul>
        {meshAvailable && (
          <ul className="flex flex-col gap-1">
            <Entry
              label="EM mesh"
              swatch={null}
              shown={settings.meshShown}
              onToggle={() => update({ meshShown: !settings.meshShown })}
            />
            <li className="flex flex-wrap gap-1.5 pl-5" aria-label="EM mesh colour">
              {MESH_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  aria-label={`EM mesh in ${c.label.toLowerCase()}`}
                  aria-pressed={c.id === settings.meshColor}
                  onClick={() => update({ meshColor: c.id })}
                  className={cn(
                    'size-4 rounded-full ring-1 ring-current/10',
                    c.id === settings.meshColor && 'ring-2 ring-current'
                  )}
                  style={{ background: c.colors[side] }}
                />
              ))}
            </li>
          </ul>
        )}
        {(settings.centreDots || settings.surfaceDots) && (
          <ul className="flex flex-col gap-0.5">
            {settings.centreDots && (
              <Entry label="Spine centre positions" swatch={DOT_COLORS.centre} shown />
            )}
            {settings.surfaceDots && (
              <Entry label="Spine surface positions" swatch={DOT_COLORS.surface} shown />
            )}
          </ul>
        )}
      </aside>
    </div>
  );
}

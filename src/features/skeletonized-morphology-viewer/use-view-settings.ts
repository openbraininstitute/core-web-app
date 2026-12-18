'use client';

import { useEffect, useState } from 'react';

import { MorphologyMode, SPINY_MESH_COLOR } from './helpers';

import type { TViewSettings } from './types';

const STORAGE_KEY = 'skeletonized-morphology-viewer:202611301:settings:view';

const DEFAULT_SETTINGS: TViewSettings = {
  morphology: MorphologyMode.Tube,
  meshShown: true,
  meshOpacity: 0.28,
  meshColor: SPINY_MESH_COLOR,
  somaShown: true,
  spinesShown: true,
  wireframe: false,
  fullDetail: true,
  sectionLine: false,
  centreDots: false,
  surfaceDots: false,
  spineSpin: false,
  ao: true,
  spin: false,
  scalebar: true,
  dark: true,
};

/** The remembered settings over the defaults, each only where it has the default's kind. */
function stored(): TViewSettings {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return DEFAULT_SETTINGS;
    const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const [key, value] of Object.entries(saved)) {
      if (key in out && typeof value === typeof out[key]) out[key] = value;
    }
    return out as TViewSettings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** The 3D view's settings, kept in this browser for the next visit. */
export function useViewSettings() {
  const [settings, setSettings] = useState(stored);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage blocked or full: the settings hold for this visit only.
    }
  }, [settings]);
  const update = (patch: Partial<TViewSettings>) => setSettings((s) => ({ ...s, ...patch }));
  return { settings, update };
}

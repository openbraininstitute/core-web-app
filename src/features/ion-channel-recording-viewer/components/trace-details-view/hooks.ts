import { TgdColor } from '@tolokoban/tgd';
import React from 'react';

import { createPalette } from '../../colors';

import type {
  IonChannelRecordingPlot,
  IonChannelRecordingProtocol,
  IonChannelRecordingRepetition,
} from '../../ion-channel-recording-parser';

export function usePlotParams(
  protocol: IonChannelRecordingProtocol | undefined,
  repetition: IonChannelRecordingRepetition | undefined,
  colorMap: Map<string, string>,
  selectedLines: string[],
  preview: string | undefined
) {
  return React.useMemo(
    () => ({
      paramsRepetition: {
        plot: repetition?.plot,
        viewKey: `${protocol?.name}/${repetition?.name}`,
        colorMap,
        selectedLines,
        preview,
        lineWidth: 1,
      },
      paramsStimuli: {
        plot: protocol?.stimuli,
        viewKey: `${protocol?.name}`,
        colorMap,
        selectedLines,
        preview,
        lineWidth: 2,
      },
    }),
    [protocol, repetition, colorMap, selectedLines, preview]
  );
}

export function useVisibleLines(plot?: IonChannelRecordingPlot) {
  const [selection, setSelection] = React.useState<string[]>([]);
  const [preview, setPreview] = React.useState<string | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new plot clears the selection
  React.useEffect(() => setSelection([]), [plot]);

  return {
    reset() {
      setSelection([]);
    },
    preview,
    setPreview,
    isVisible(name: string) {
      return selection.length === 0 || name === preview || selection.includes(name);
    },
    show(name: string) {
      if (!selection.includes(name)) setSelection([...selection, name]);
    },
    hide(name: string) {
      if (selection.includes(name))
        setSelection(selection.filter((selectedName) => selectedName !== name));
    },
    selection,
    setSelection,
  };
}

export function useColorMap(plot?: IonChannelRecordingPlot): Map<string, string> {
  return React.useMemo(() => {
    const colorMap = new Map<string, string>();
    if (plot && plot.lines.length > 0) {
      const palette = createPalette(plot.lines.length);
      let paletteIndex = 0;
      for (const line of plot.lines) {
        const color = new TgdColor();
        color.parse(palette[paletteIndex++]);
        colorMap.set(line.id, color.toString());
      }
    }
    return colorMap;
  }, [plot]);
}

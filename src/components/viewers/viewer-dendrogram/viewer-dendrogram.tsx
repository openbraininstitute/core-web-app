import React from 'react';

import { classNames } from '@/util/utils';
import { cn } from '@/utils/css-class';

import { IconCircular } from './icons/circular';
import { IconStraight } from './icons/straight';
import { DendrogramMode, usePainterDendrogram } from './painter/painter';

import type { Morphology } from '@/services/bluenaas-single-cell/types';
import type { TDendrogramMode } from './painter/painter';

import styles from './viewer-dendrogram.module.css';

export interface ViewerDendrogramProps {
  className?: string;
  morphology: Morphology;
}

export function ViewerDendrogram({ className, morphology }: ViewerDendrogramProps) {
  const { painter, hoveredItem } = usePainterDendrogram(morphology);
  const [mode, setMode] = React.useState<TDendrogramMode>(DendrogramMode.Straight);
  React.useEffect(() => {
    painter.mode = mode;
  }, [mode, painter]);
  const toggleMode = () => {
    setMode(mode === DendrogramMode.Circular ? DendrogramMode.Straight : DendrogramMode.Circular);
  };

  return (
    <div className={classNames(className, styles.viewerDendrogram)}>
      <canvas ref={painter.init} />
      <button type="button" onClick={toggleMode}>
        {mode === DendrogramMode.Circular ? <IconStraight /> : <IconCircular />}
      </button>
      {hoveredItem && (
        <div className={cn(styles.hover, styles.top)}>
          <div>Section name:</div>
          <div>{hoveredItem.section.name}</div>
        </div>
      )}
    </div>
  );
}

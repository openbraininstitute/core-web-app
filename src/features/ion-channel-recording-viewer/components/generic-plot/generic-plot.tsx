import useBreakpoint from 'antd/lib/grid/hooks/useBreakpoint';
import Plotly, { type Data, type Layout } from 'plotly.js-dist-min';
import React from 'react';

import { classNames } from '@/util/utils';

import styles from './generic-plot.module.css';

export interface GenericPlotProps<T> {
  className?: string;
  data?: T | null;
  factory: (data: T) => {
    data: Data[];
    layout: Partial<Layout>;
  };
  toolbar?: boolean;
}

export function GenericPlot<T>({ className, data, factory, toolbar = false }: GenericPlotProps<T>) {
  const { md = false } = useBreakpoint();
  const displayModeBar = toolbar && md;
  const refPlot = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const plot = refPlot.current;
    if (!plot || !data) return;

    const paint = () => {
      const plotlyParams = factory(data);
      Plotly.react(plot, plotlyParams.data, plotlyParams.layout, {
        ...PLOT_CONFIG,
        displayModeBar,
      });
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(plot);
    return () => observer.unobserve(plot);
  }, [data, factory, displayModeBar]);
  return <div className={classNames(className, styles.genericPlot)} ref={refPlot} />;
}

const PLOT_CONFIG: Partial<Plotly.Config> = {
  responsive: true,
  displaylogo: false,
  showSendToCloud: false,
  autosizable: true,
  modeBarButtonsToRemove: ['select2d', 'lasso2d'],
};

import { ReloadOutlined } from '@ant-design/icons';

import { Button } from '@/ui/molecules/button';
import { PanelStatus, type TPanelStatus } from '@/ui/molecules/panel-state/constants';
import { NeuronSignal } from '@/ui/molecules/panel-state/neuron-signal';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

const ROW_WIDTHS = ['62%', '44%', '71%', '38%', '56%', '66%', '41%', '59%', '48%', '68%'];

function GhostRows({ isMoving }: { isMoving: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 flex flex-col justify-evenly px-5 mask-[radial-gradient(closest-side,transparent_55%,black)]',
        isMoving && 'motion-safe:animate-pulse'
      )}
    >
      {ROW_WIDTHS.map((width) => (
        <div key={width} className="flex items-center justify-between gap-6">
          <span className="h-2.5 rounded-full bg-current/12" style={{ width }} />
          <span className="h-2.5 w-10 shrink-0 rounded-full bg-current/8" />
        </div>
      ))}
    </div>
  );
}

type TPanelStateProps = {
  status: TPanelStatus;
  title: string;
  description?: ReactNode;
  onRetry?: () => void;
  /** Faint rows behind the message, where a list stands otherwise. */
  hasRows?: boolean;
  className?: string;
};

/** Fills a panel that is loading, has nothing to show or failed; drawn in the current text colour. */
export function PanelState({
  status,
  title,
  description,
  onRetry,
  hasRows = false,
  className,
}: TPanelStateProps) {
  return (
    <div
      role={status === PanelStatus.Failed ? 'alert' : 'status'}
      data-testid={`panel-state-${status}`}
      className={cn(
        'relative flex h-full min-h-60 w-full flex-col items-center justify-center overflow-hidden px-6 py-8 text-center',
        className
      )}
    >
      {hasRows && <GhostRows isMoving={status === PanelStatus.Loading} />}
      <div className="relative flex max-w-72 flex-col items-center gap-1.5 transition-[opacity,translate] duration-300 ease-out starting:translate-y-1 starting:opacity-0">
        <NeuronSignal status={status} />
        <p className="mt-3 text-lg leading-snug font-semibold text-balance">{title}</p>
        {description && (
          <p className="text-sm leading-relaxed text-pretty opacity-75">{description}</p>
        )}
        {onRetry && (
          <Button
            type="button"
            rounded
            variant="icon"
            onClick={onRetry}
            className="mt-4 border border-current/30 bg-current/5 hover:border-current/60 hover:bg-current/10 focus-visible:ring-current/40"
          >
            <ReloadOutlined aria-hidden />
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}

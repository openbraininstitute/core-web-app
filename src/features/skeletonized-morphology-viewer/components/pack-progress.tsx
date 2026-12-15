import { Progress, Spin } from 'antd';

import { LEAVE_HINT, type TPackWait } from '../pack-note';

export function PackProgress({ wait }: { wait: TPackWait }) {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center"
      data-testid="spiny-pack-progress"
    >
      <div className="font-semibold text-primary-9 text-sm">{wait.title}</div>
      {wait.share === null ? (
        <Spin />
      ) : (
        <Progress
          className="m-0! w-64 max-w-full"
          percent={Math.round(wait.share * 100)}
          showInfo={false}
          strokeColor="var(--color-primary-6)"
          trailColor="var(--color-primary-1)"
        />
      )}
      {wait.detail && <div className="text-neutral-4 text-xs tabular-nums">{wait.detail}</div>}
      <div className="max-w-72 pt-2 text-neutral-4 text-xs">{LEAVE_HINT}</div>
    </div>
  );
}

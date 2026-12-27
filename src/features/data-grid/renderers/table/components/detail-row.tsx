import { noop } from 'es-toolkit';

import { DetailRowHost } from '@/features/data-grid/react/detail-row-host';
import { TableRole } from '@/features/data-grid/renderers/table/constants';
import { exposeVisibleWidth } from '@/features/data-grid/renderers/table/helpers';
import useResizeObserver from '@/hooks/use-resize-observer-w-ref';

import type { IDetailRowProps } from '@/features/data-grid/renderers/table/types';

export function DetailRow<Row>({ scrollRef, ...props }: IDetailRowProps<Row>) {
  useResizeObserver(scrollRef, exposeVisibleWidth);

  return (
    <tr
      role={TableRole.Row}
      className="relative col-span-full block after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-gray-100"
    >
      <td
        role={TableRole.Cell}
        className="sticky left-0 block w-(--visible-width,100%) overflow-auto bg-gray-50/50 p-0 pl-(--pinned-left)"
      >
        <DetailRowHost {...props} onHeight={noop} />
      </td>
    </tr>
  );
}

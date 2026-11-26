import { PlusOutlined } from '@ant-design/icons';

import { cn } from '@/utils/css-class';

/**
 * Whether new blocks can be added to a dictionary right now. Shared by the row's "+" and the
 * section overview's Add button.
 */
export function canAddEntry({
  campaignId,
  loading,
  readOnly,
  isChatReady,
  highlightCount,
}: {
  campaignId: string;
  loading: boolean;
  readOnly: boolean;
  isChatReady: boolean;
  highlightCount: number;
}) {
  return !campaignId && !loading && !readOnly && isChatReady && highlightCount === 0;
}

/** The "Add <block>" button: it opens the variant picker, which then creates the block. */
export function AddEntryButton({
  singularName,
  onClick,
  testId,
}: {
  singularName?: string;
  onClick: () => void;
  testId: string;
}) {
  return (
    <button
      data-testid={testId}
      // Set apart from the entries over it: outlined in navy round a navy plus.
      className={cn(
        'group/add text-primary-9 flex h-12.5 min-h-12.5 w-full min-w-37.5 items-center ',
        'justify-between rounded-full border-2 border-primary-9/35 bg-white px-5 py-2 text-sm font-semibold',
        'hover:border-primary-9 hover:bg-primary-9/5 transition-colors ease-in-out'
      )}
      type="button"
      onClick={onClick}
    >
      <span>
        Add <span className="lowercase">{singularName}</span>
      </span>
      <span className="bg-primary-9 flex size-6 shrink-0 items-center justify-center rounded-full text-white transition-transform group-hover/add:scale-110">
        <PlusOutlined className="text-xs" />
      </span>
    </button>
  );
}

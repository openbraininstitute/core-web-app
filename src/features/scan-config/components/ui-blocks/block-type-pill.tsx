import { renderMathInText } from '@/features/scan-config/components/shared/render-math-in-text';
import { MarkdownDescription } from '@/ui/molecules/markdown-description';

import type { TBlockTypePillProps } from '@/features/scan-config/types';

/** A block type offered by "Add new": a pill that opens to its description while hovered. */
export function BlockTypePill({ block, onClick, testId, itemAttribute }: TBlockTypePillProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      data-scan-config-block-element-item={itemAttribute}
      onClick={onClick}
      className="group text-primary-8 w-full cursor-pointer rounded-[25px] bg-white px-5 text-left drop-shadow transition-[filter] hover:drop-shadow-md focus-visible:drop-shadow-md"
    >
      <span className="flex min-h-[50px] items-center">{renderMathInText(block.title)}</span>
      <span className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-out group-hover:grid-rows-[1fr] group-focus-visible:grid-rows-[1fr]">
        <span className="overflow-hidden">
          <MarkdownDescription className="text-primary-9 pb-4 text-sm">
            {block.description}
          </MarkdownDescription>
        </span>
      </span>
    </button>
  );
}

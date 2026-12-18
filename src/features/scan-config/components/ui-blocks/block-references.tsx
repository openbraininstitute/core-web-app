'use client';

import { Fragment, useState } from 'react';

import { blockLabel } from '@/features/scan-config/components/block-references';
import { useOpenBlock } from '@/features/scan-config/components/hooks/open-block';
import {
  useBlocksReferencing,
  useReferencedBlocks,
} from '@/features/scan-config/hooks/use-block-references';

import type { TBlockTarget } from '@/features/scan-config/components/rewrite-block-references';
import type { ConfigSchema } from '@/features/scan-config/types';

const SHOWN_NAMES = 3;

const LINK_CLASS = 'cursor-pointer text-primary-8 hover:underline';

function ReferenceLine({
  label,
  blocks,
  testId,
  schema,
}: {
  label: string;
  blocks: TBlockTarget[];
  testId: string;
  schema: ConfigSchema;
}) {
  const openBlock = useOpenBlock();
  const [expanded, setExpanded] = useState(false);
  if (blocks.length === 0) return null;
  const shown = expanded ? blocks : blocks.slice(0, SHOWN_NAMES);
  const hidden = blocks.length - shown.length;
  return (
    <p data-testid={testId} className="text-xs text-neutral-4">
      {label}:{' '}
      {shown.map((block, index) => (
        <Fragment key={`${block.dictionary}\n${block.name}`}>
          {index > 0 && ', '}
          {openBlock ? (
            <button
              type="button"
              className={LINK_CLASS}
              data-testid={['scan-config-reference-link', block.dictionary, block.name]
                .filter(Boolean)
                .join('-')}
              onClick={() => openBlock(block.dictionary, block.name)}
            >
              {blockLabel(schema, block)}
            </button>
          ) : (
            blockLabel(schema, block)
          )}
        </Fragment>
      ))}
      {hidden > 0 && (
        <>
          {' '}
          <button
            type="button"
            className={LINK_CLASS}
            data-testid="scan-config-references-more"
            onClick={() => setExpanded(true)}
          >
            +{hidden} more
          </button>
        </>
      )}
    </p>
  );
}

/** The blocks that use this block and those it uses, each a link to its form inside the template. */
export function BlockReferences({
  schema,
  rootElement,
  entry,
}: {
  schema: ConfigSchema;
  rootElement: string;
  entry: string;
}) {
  const block = { dictionary: rootElement, name: entry };
  const usedBy = useBlocksReferencing(schema, block);
  const dependsOn = useReferencedBlocks(schema, block);
  if (usedBy.length === 0 && dependsOn.length === 0) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <ReferenceLine label="Used by" blocks={usedBy} testId="scan-config-used-by" schema={schema} />
      <ReferenceLine
        label="Depends on"
        blocks={dependsOn}
        testId="scan-config-depends-on"
        schema={schema}
      />
    </div>
  );
}

'use client';

import { RiCloseLine } from '@remixicon/react';
import { Drawer } from 'antd';

import type { ReactNode } from 'react';

export type TSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** A short word above the title, such as "Job". */
  kind?: string;
  /** Beside the kind, such as a copy-id button. */
  titleExtra?: ReactNode;
  /** Under the header. */
  actions?: ReactNode;
  width?: number;
  children: ReactNode;
};

/** A panel over the right of the page, without a mask and without narrowing the page. */
export function Sheet({
  open,
  onClose,
  title,
  kind,
  titleExtra,
  actions,
  width = 440,
  children,
}: TSheetProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement="right"
      width={width}
      mask={false}
      closable={false}
      destroyOnHidden
      aria-label={title}
      rootClassName="max-w-full"
      styles={{
        wrapper: {
          maxWidth: '100%',
          boxShadow: '-8px 0 24px color-mix(in srgb, var(--color-primary-9) 8%, transparent)',
        },
        body: { padding: '20px 24px 32px' },
      }}
    >
      <div className="flex flex-col gap-[18px]" data-testid="sheet">
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {(kind || titleExtra) && (
              <div className="text-neutral-4 flex items-center gap-2 text-[13px]">
                {kind}
                {titleExtra}
              </div>
            )}
            <h2 className="text-primary-9 text-[22px] leading-tight font-bold break-words">
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="border-neutral-2 text-primary-9 hover:bg-neutral-1 focus-visible:outline-primary-8 flex size-8 shrink-0 items-center justify-center rounded-full border focus-visible:outline-2"
          >
            <RiCloseLine size={18} />
          </button>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        {children}
      </div>
    </Drawer>
  );
}

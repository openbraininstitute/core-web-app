import { BreadcrumbTrail } from '@/ui/molecules/breadcrumb';
import { ButtonCopyId } from '@/ui/molecules/button-copy-id';

import { StatusPill } from './status-pill';

import type { ReactNode } from 'react';

type TCrumb = { label: string; href: string };

/** "⧉ ID": copies the whole id, which its tooltip shows. */
export function CopyIdButton({ id }: { id: string }) {
  return (
    <ButtonCopyId
      value={id}
      tooltip={<span className="font-mono">{id}</span>}
      classNames={{
        button: 'h-8 shrink-0 flex-row-reverse gap-1 pr-2 pl-1',
        icon: 'size-6 border-transparent',
        glyph: 'size-3.5',
      }}
    >
      <span className="text-sm">ID</span>
    </ButtonCopyId>
  );
}

export function PageHeader({
  title,
  id,
  parent,
  deleted,
  actions,
  children,
}: {
  title: string;
  id?: string;
  /** The pages above this one, outermost first. */
  parent?: TCrumb | TCrumb[];
  deleted?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {parent && (
        <BreadcrumbTrail
          items={[
            ...[parent].flat().map(({ label, href }) => ({ key: href, label, href })),
            { key: 'current', label: title },
          ]}
        />
      )}
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="text-primary-9 truncate text-xl font-bold">{title}</h1>
          {id && <CopyIdButton id={id} />}
          {deleted && <StatusPill tone="bad">Deleted</StatusPill>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="text-neutral-4 max-w-3xl">{children}</div>}
    </div>
  );
}

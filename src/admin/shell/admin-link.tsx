import Link from 'next/link';

import { cn } from '@/utils/css-class';

import { ADMIN_ROOT } from '../routes';

import type { ReactNode } from 'react';

const ROUTES = {
  vlab: 'virtual-labs',
  project: 'projects',
  user: 'users',
  promotion: 'promotions',
  course: 'courses',
  account: 'accounting/accounts',
  accountingJob: 'accounting/usage',
  accountingPrice: 'accounting/prices',
};

export type TAdminLinkKind = keyof typeof ROUTES;

export function adminHref(kind: TAdminLinkKind, id: string) {
  return `${ADMIN_ROOT}/${ROUTES[kind]}/${encodeURIComponent(id)}`;
}

// Without a label the id is shortened, in mono, with the whole id on hover.
export function AdminLink({
  kind,
  id,
  label,
  className,
}: {
  kind: TAdminLinkKind;
  id: string | null | undefined;
  label?: ReactNode;
  className?: string;
}) {
  if (!id) return <span className="text-neutral-4">—</span>;

  return (
    <Link
      href={adminHref(kind, id)}
      prefetch={false}
      title={label ? undefined : id}
      className={cn('text-primary-9 hover:underline', !label && 'font-mono text-sm', className)}
    >
      {label ?? `${id.slice(0, 8)}…`}
    </Link>
  );
}

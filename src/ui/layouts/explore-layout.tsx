import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
};

export function DataLayout({ children }: Props) {
  return (
    <div
      id="data-layout"
      data-testid="data-layout"
      className="bg-background grid h-full w-[calc(100%+var(--page-gutter))] grid-cols-[27rem_1fr] grid-rows-[1fr] overflow-x-clip [grid-template-areas:'main_main']"
    >
      {children}
    </div>
  );
}

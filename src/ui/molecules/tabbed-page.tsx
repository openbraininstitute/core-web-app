'use client';

import React, { type ReactElement, type ReactNode, useState } from 'react';

import { type TViewVariant, ViewVariant } from '@/constants';
import { EmptyInline } from '@/ui/molecules/feedback-card';
import {
  detailViewTabbedContentClass,
  detailViewTabbedTabButtonClass,
} from '@/ui/segments/detail-view/variant-styles';
import { cn } from '@/utils/css-class';

import { Button } from './button';

type TabProps = {
  visible?: boolean; //eslint-disable-line
  label: string; //eslint-disable-line
  testId?: string; //eslint-disable-line
  children: ReactNode;
};

export function Tab({ children }: TabProps) {
  return <>{children}</>;
}

type TabsProps = {
  children: ReactElement<TabProps> | ReactElement<TabProps>[];
  defaultIndex?: number;
  defaultMessage: string;
  variant?: TViewVariant;
  exposeSelection?: boolean;
};

export default function Tabs({
  children,
  defaultIndex = 0,
  defaultMessage,
  variant = ViewVariant.Light,
  exposeSelection = false,
}: TabsProps) {
  const tabs = React.Children.toArray(children).filter((t) => {
    return Boolean((t as ReactElement<TabProps>).props.visible ?? true);
  }) as ReactElement<TabProps>[];

  const [activeIndex, setActiveIndex] = useState(defaultIndex);

  if (tabs.length === 0) {
    return <EmptyInline message={defaultMessage} variant={variant} />;
  }

  function rounded(index: number) {
    if (index === 0 && index === tabs.length - 1) return 'rounded-full!';
    if (index === 0) return 'rounded-l-full!';
    if (index === tabs.length - 1) return 'rounded-r-full!';
    return undefined;
  }

  return (
    <div className="w-full">
      <div className="inline-flex w-full flex-wrap">
        {tabs.map((tab, index) => (
          <Button
            size="lg"
            variant={variant === ViewVariant.Default ? 'ghost' : 'outline'}
            key={tab.props.label}
            data-testid={tab.props.testId}
            aria-current={exposeSelection && activeIndex === index ? 'true' : undefined}
            onClick={() => setActiveIndex(index)}
            active={variant === ViewVariant.Light && activeIndex === index}
            className={cn(
              detailViewTabbedTabButtonClass(variant, activeIndex === index),
              rounded(index),
              { 'rounded-none': variant === ViewVariant.Light }
            )}
            borderless={variant === ViewVariant.Default}
          >
            {tab.props.label}
          </Button>
        ))}
      </div>
      <div className={detailViewTabbedContentClass(variant)}>{tabs[activeIndex]}</div>
    </div>
  );
}

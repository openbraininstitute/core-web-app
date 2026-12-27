'use client';

import { Slot } from '@radix-ui/react-slot';
import Link from 'next/link';
import { type ComponentProps, useEffect, useRef, useState } from 'react';

const REST_MS = 65;

type THoverPrefetchLinkProps = ComponentProps<typeof Link> & {
  onlyOnHover?: boolean;
  onIntent?: () => void;
};

function savesData() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}

/**
 * A link that loads its whole page, data included, once the pointer or the keyboard rests on it.
 *
 * @param prefetch - what it loads before that, as in `Link`; with `false` it never loads anything
 * @param onlyOnHover - load nothing before that, not even the static part of the page
 * @param onIntent - runs when a person is about to follow it: after the rest, or as a press starts
 */
export function HoverPrefetchLink({
  prefetch,
  onlyOnHover,
  onIntent,
  ...props
}: THoverPrefetchLinkProps) {
  const [isRestedOn, setIsRestedOn] = useState(false);
  const timer = useRef<number>(undefined);
  const isOff = prefetch === false || props.target === '_blank';

  const onPress = () => {
    window.clearTimeout(timer.current);
    if (!isRestedOn && !isOff && !savesData()) onIntent?.();
  };
  const onEnter = () => {
    window.clearTimeout(timer.current);
    if (isOff || savesData()) return;
    timer.current = window.setTimeout(() => {
      setIsRestedOn(true);
      onIntent?.();
    }, REST_MS);
  };
  const onLeave = () => {
    window.clearTimeout(timer.current);
    setIsRestedOn(false);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <Slot
      onPointerDown={onPress}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
    >
      <Link {...props} prefetch={isRestedOn || (onlyOnHover ? false : prefetch)} />
    </Slot>
  );
}

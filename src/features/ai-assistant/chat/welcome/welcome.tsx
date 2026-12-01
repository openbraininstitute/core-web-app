import React from 'react';

import { classNames } from '@/util/utils';

import styles from './welcome.module.css';

/** A four-pointed star of `r` about (`x`, `y`), its sides drawn in a little towards the middle. */
const star = (x: number, y: number, r: number) => {
  const k = r * 0.18;
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`;
};

/** Three stars, a large one and two small, the mark AI goes by. */
function AiSparkles() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path
        fill="currentColor"
        d={`${star(10.5, 13.5, 8)}${star(19, 5, 3.6)}${star(4.5, 4.5, 2.4)}`}
      />
    </svg>
  );
}

interface WelcomeProps {
  className?: string;
}

export default function Welcome({ className }: WelcomeProps) {
  return (
    <div className={classNames(styles.welcome, className)}>
      <div>
        {/* five hexagons interlocked, the middle one the assistant's (the user asked for the home's hexagons) */}
        <div className={styles.hexes} aria-hidden>
          {[
            [0, 0, 0],
            [53, 0, 1.4],
            [106, 0, 2.8],
            [26.5, 41, 4.2],
            [79.5, 41, 5.6],
          ].map(([x, y, delay], i) => (
            <span
              key={`${x}-${y}`}
              className={classNames(styles.hex, i === 1 && styles.on)}
              style={{ left: x, top: y, animationDelay: `-${delay}s` }}
            >
              {i === 1 && <AiSparkles />}
            </span>
          ))}
        </div>
        <p>Welcome to the OBI platform! </p>
        <p>
          I&apos;m here to help you search the literature, explore our database, and set up your own
          simulations.
        </p>
      </div>
    </div>
  );
}

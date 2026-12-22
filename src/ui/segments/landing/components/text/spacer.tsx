import React from 'react';

import { isType } from '@/util/type-guards';
import { classNames } from '@/util/utils';

import ViewError from '../error';

import styles from './spacer.module.css';

interface SpacerProps {
  className?: string;
  value: unknown;
}

export default function Spacer({ className, value }: SpacerProps) {
  if (isSpacerDef(value)) {
    return <div className={classNames(className, styles.spacer, styles[value.value.size])} />;
  }
  return (
    <ViewError>
      <details>
        <summary>
          Unknown <strong>spacer</strong> attributes:
        </summary>
        <pre>{JSON.stringify(value, null, '  ')}</pre>
      </details>
    </ViewError>
  );
}

interface SpacerDef {
  value: {
    size: 'small' | 'medium' | 'large';
  };
}

function isSpacerDef(data: unknown): data is SpacerDef {
  return isType(data, {
    value: {
      size: ['literal', 'small', 'medium', 'large'],
    },
  });
}

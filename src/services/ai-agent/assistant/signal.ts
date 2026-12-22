/* eslint-disable react-hooks/rules-of-hooks */
import React from 'react';

import GenericEvent from '@/util/generic-event';

export class Signal<T> {
  private value: T;

  public readonly event = new GenericEvent<T>();

  constructor(initialValue: T) {
    this.value = initialValue;
  }

  get(): T {
    return this.value;
  }

  readonly set = (value: T) => {
    if (value === this.value) return;

    this.value = value;
    this.event.dispatch(value);
  };

  private readonly subscribe = (onChange: () => void) => {
    this.event.addListener(onChange);
    return () => this.event.removeListener(onChange);
  };

  private readonly getSnapshot = () => this.value;

  use(): [value: T, setValue: (value: T) => void] {
    // biome-ignore lint/correctness/useHookAtTopLevel: use() is itself a hook, called at the top of components
    const value = React.useSyncExternalStore(this.subscribe, this.getSnapshot, this.getSnapshot);
    return [value, this.set];
  }

  useValue() {
    const [value] = this.use();
    return value;
  }
}

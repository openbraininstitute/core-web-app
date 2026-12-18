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

  use(): [value: T, setValue: (value: T) => void] {
    // biome-ignore lint/correctness/useHookAtTopLevel: use() is a hook method called only from components
    const [value, setValue] = React.useState(this.value);
    // biome-ignore lint/correctness/useHookAtTopLevel: use() is a hook method called only from components
    React.useEffect(() => {
      this.event.addListener(setValue);
      return () => this.event.removeListener(setValue);
    }, []);
    return [value, this.set];
  }

  useValue() {
    const [value] = this.use();
    return value;
  }
}

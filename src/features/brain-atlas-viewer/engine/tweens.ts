interface ITween {
  from: number;
  to: number;
  start: number;
  ms: number;
  isColor: boolean;
  apply: (value: number) => void;
  done?: () => void;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export class Tweens {
  private running = new Map<string, ITween>();

  private values = new Map<string, number>();

  constructor(public instant: boolean) {}

  to(
    name: string,
    {
      from,
      to,
      ms,
      delay = 0,
      isColor = false,
      apply,
      done,
    }: {
      from: number;
      to: number;
      ms: number;
      delay?: number;
      isColor?: boolean;
      apply: (value: number) => void;
      done?: () => void;
    }
  ) {
    const start = this.values.get(name) ?? from;
    if (this.instant || ms <= 0) {
      this.running.delete(name);
      this.values.set(name, to);
      apply(to);
      done?.();
      return;
    }
    this.values.set(name, start);
    apply(start);
    this.running.set(name, {
      from: start,
      to,
      start: performance.now() + delay,
      ms,
      isColor,
      apply,
      done,
    });
  }

  get reshapes(): boolean {
    return [...this.running.values()].some(({ isColor }) => !isColor);
  }

  forget(name: string) {
    this.running.delete(name);
    this.values.delete(name);
  }

  step(now = performance.now()): boolean {
    for (const [name, tween] of [...this.running]) {
      const t = Math.min(1, Math.max(0, (now - tween.start) / tween.ms));
      const value = tween.from + (tween.to - tween.from) * easeOut(t);
      this.values.set(name, value);
      tween.apply(value);
      if (t < 1) continue;
      this.running.delete(name);
      tween.done?.();
    }
    return this.running.size > 0;
  }
}

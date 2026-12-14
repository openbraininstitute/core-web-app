/** A playback speed, as a fraction of real time, as the widgets' speed controls name it. */
export const speedLabel = (speed: number) =>
  speed === 1 ? 'real time' : `1/${Math.round(1 / speed)} real time`;

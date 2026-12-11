export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const SPRING_PRESS = { type: 'spring', stiffness: 500, damping: 30, mass: 0.6 } as const;
export const SPRING_LAYOUT = { type: 'spring', stiffness: 360, damping: 32, mass: 0.6 } as const;
/** An icon or label trading places inside a control (a chevron turning, a folder opening). */
export const SPRING_SWAP = { type: 'spring', stiffness: 460, damping: 30, mass: 0.55 } as const;
/** A title unfolding in place: quick, settles with the faintest give, so what is below glides. */
export const SPRING_UNFOLD = { type: 'spring', stiffness: 300, damping: 30, mass: 0.9 } as const;

'use client';

/** This year, read when rendered: kept out of the prerendered shell by its Suspense boundary. */
export function CurrentYear() {
  return new Date().getFullYear();
}

function cssZoomOf(element: Element): number {
  let zoom = 1;
  for (let node: Element | null = element; node; node = node.parentElement) {
    zoom *= Number.parseFloat(getComputedStyle(node).zoom) || 1;
  }
  return zoom;
}

/** `getBoundingClientRect` in viewport px, also where WebKit before Safari 26 returns it in the CSS `zoom`'s own px. */
export function viewportRect(element: HTMLElement): DOMRect {
  const rect = element.getBoundingClientRect();
  const zoom = cssZoomOf(element);
  const local = element.offsetHeight;
  const unzoomed =
    zoom !== 1 &&
    local > 0 &&
    Math.abs(rect.height - local) < 0.5 &&
    Math.abs(rect.height - local * zoom) >= 0.5;
  if (!unzoomed) return rect;
  return new DOMRect(rect.x * zoom, rect.y * zoom, rect.width * zoom, rect.height * zoom);
}

/** Over a scene with nothing to draw because no population of the circuit has x/y/z positions. */
export function NoPositionsNotice() {
  return (
    <div
      role="status"
      data-testid="circuit-viz-no-positions"
      className="absolute inset-0 flex items-center justify-center px-4"
    >
      <div className="max-w-sm rounded-xl bg-white/90 px-4 py-3 text-center text-sm text-primary-9 shadow-md ring-1 ring-black/5">
        <strong className="block">No positions to draw</strong>
        This circuit’s neurons have no x/y/z positions, so there is nothing to show in 3D.
      </div>
    </div>
  );
}

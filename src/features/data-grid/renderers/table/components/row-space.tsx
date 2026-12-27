export function RowSpace({ rows }: { rows: number }) {
  if (rows === 0) return null;
  return (
    <tr
      aria-hidden
      className="col-span-full block"
      style={{ height: `calc(var(--row-height) * ${rows})` }}
    />
  );
}

/** Rows the sections take in `tracks` columns, wrapping in order as CSS grid places them. */
function rowsFor(spans: number[], tracks: number): number {
  let rows = 0;
  let col = tracks;
  for (const raw of spans) {
    const span = Math.min(Math.max(1, raw || 1), tracks);
    if (col + span > tracks) {
      rows++;
      col = 0;
    }
    col += span;
  }
  return rows;
}

/**
 * Auto spreads the sections over even rows: 8 sections where 5 fit become 4 + 4, not 5 + 3.
 * The narrowest grid that keeps the row count and every section span that fits; one row keeps all columns.
 */
export function balancedTracks(spans: number[], fit: number): number {
  const rows = rowsFor(spans, fit);
  if (rows <= 1) return fit;
  const widest = spans.reduce((a, s) => Math.max(a, Math.min(Math.max(1, s || 1), fit)), 1);
  for (let t = widest; t < fit; t++) if (rowsFor(spans, t) === rows) return t;
  return fit;
}

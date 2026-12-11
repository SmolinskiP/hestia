/** Rows a section's tiles take in `cols` columns, placed in order the way CSS grid auto-places them. */
export function tileRows(tiles: { w: number; h: number }[], cols: number): number {
  const taken: boolean[][] = [];
  const free = (r: number, c: number, w: number, h: number) => {
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (taken[y]?.[x]) return false;
    return true;
  };
  let row = 0;
  let col = 0;
  let rows = 0;
  for (const t of tiles) {
    const w = Math.min(Math.max(1, t.w), cols);
    const h = Math.max(1, t.h);
    for (;;) {
      if (col + w > cols) {
        row++;
        col = 0;
        continue;
      }
      if (free(row, col, w, h)) break;
      col++;
    }
    for (let y = row; y < row + h; y++) for (let x = col; x < col + w; x++) (taken[y] ??= [])[x] = true;
    rows = Math.max(rows, row + h);
    col += w;
  }
  return rows;
}

export interface Placed {
  col: number;
  row: number;
  span: number;
  rows: number;
}

/**
 * Masonry: each section goes where the columns it needs are lowest (the leftmost such place on a tie),
 * in the order of the view. Heights are in slots: half a tile row, plus one for a section's title.
 */
export function masonry(sections: { span: number; slots: number }[], tracks: number): Placed[] {
  const h = Array<number>(tracks).fill(0);
  return sections.map(s => {
    const span = Math.min(Math.max(1, s.span || 1), tracks);
    let best = 0;
    let top = Infinity;
    for (let c = 0; c + span <= tracks; c++) {
      const at = Math.max(...h.slice(c, c + span));
      if (at < top) {
        top = at;
        best = c;
      }
    }
    for (let c = best; c < best + span; c++) h[c] = top + s.slots;
    return { col: best, row: top, span, rows: s.slots };
  });
}

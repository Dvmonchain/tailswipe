/**
 * Squarified treemap (Bruls, Huizing & van Wijk): lays out values as rectangles whose areas are
 * proportional to the values, keeping them as close to square as possible. Pure; units are
 * whatever width/height you pass (we use 100×100 and render as percentages).
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function worst(row: number[], side: number) {
  const sum = row.reduce((a, b) => a + b, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  const s2 = side * side;
  const sum2 = sum * sum;
  return Math.max((s2 * max) / sum2, sum2 / (s2 * min));
}

/** Rectangles in the same order as `values` (which should be sorted largest first). */
export function squarify(values: readonly number[], width: number, height: number): Rect[] {
  const total = values.reduce((a, b) => a + Math.max(0, b), 0);
  const out: Rect[] = values.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
  if (total <= 0 || width <= 0 || height <= 0) return out;
  const scale = (width * height) / total;
  const areas = values.map((v) => Math.max(0, v) * scale);

  let x = 0;
  let y = 0;
  let w = width;
  let h = height;
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(w, h);
    const row: number[] = [areas[i]!];
    let j = i + 1;
    while (j < areas.length && worst([...row, areas[j]!], side) <= worst(row, side)) {
      row.push(areas[j]!);
      j++;
    }
    const sum = row.reduce((a, b) => a + b, 0);
    if (w >= h) {
      // Lay the row out as a column on the left.
      const colW = sum / h;
      let cy = y;
      row.forEach((a, k) => {
        const rh = colW > 0 ? a / colW : 0;
        out[i + k] = { x, y: cy, w: colW, h: rh };
        cy += rh;
      });
      x += colW;
      w -= colW;
    } else {
      // Lay the row out across the top.
      const rowH = sum / w;
      let cx = x;
      row.forEach((a, k) => {
        const rw = rowH > 0 ? a / rowH : 0;
        out[i + k] = { x: cx, y, w: rw, h: rowH };
        cx += rw;
      });
      y += rowH;
      h -= rowH;
    }
    i = j;
  }
  return out;
}

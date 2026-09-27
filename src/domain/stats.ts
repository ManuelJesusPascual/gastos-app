import type { Cents } from './money';

export type CategoryTotal = { categoryId: string; name: string; total: Cents };

export type Slice = { key: string; name: string; total: Cents; categoryIds: string[]; colorIndex: number };

/**
 * Las categorías del anillo: las 4 mayores y el resto sumado en «Otros».
 * Si hay 5 o menos, se muestran todas.
 */
export function donutSlices(totals: CategoryTotal[], maxSlices = 5): Slice[] {
  const sorted = totals.filter((t) => t.total > 0).sort((a, b) => b.total - a.total);
  const toSlice = (t: CategoryTotal, i: number): Slice => ({ key: t.categoryId, name: t.name, total: t.total, categoryIds: [t.categoryId], colorIndex: i });
  if (sorted.length <= maxSlices) return sorted.map(toSlice);
  const head = sorted.slice(0, maxSlices - 1).map(toSlice);
  const rest = sorted.slice(maxSlices - 1);
  head.push({
    key: 'otros',
    name: 'Otros',
    total: rest.reduce((a, r) => a + r.total, 0),
    categoryIds: rest.map((r) => r.categoryId),
    colorIndex: maxSlices - 1,
  });
  return head;
}

export type Arc = { dash: number; offset: number };

/** Longitudes de cada tramo del anillo (stroke-dasharray) con un pequeño hueco entre tramos. */
export function donutArcs(values: number[], circumference: number, gap = 2): Arc[] {
  const total = values.reduce((a, v) => a + v, 0);
  if (total <= 0) return values.map(() => ({ dash: 0, offset: 0 }));
  let acc = 0;
  return values.map((v) => {
    const len = (v / total) * circumference;
    const arc = { dash: Math.max(0, len - (values.length > 1 ? gap : 0)), offset: -acc };
    acc += len;
    return arc;
  });
}

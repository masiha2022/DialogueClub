/**
 * Free-pick role table layout by player/card count.
 * Product rule: ≤12 → 3 cols | 13–20 → 4 cols | 21+ → 5 cols
 */
export type FreePickGridLayout = {
  cols: 3 | 4 | 5;
  gridColsClass: 'grid-cols-3' | 'grid-cols-4' | 'grid-cols-5';
  cardMaxWidth: string;
  tableMaxWidth: string;
};

export function getFreePickGridLayout(total: number): FreePickGridLayout {
  const n = Math.max(0, Math.floor(total));
  let cols: 3 | 4 | 5;
  if (n <= 12) cols = 3;
  else if (n <= 20) cols = 4;
  else cols = 5;

  const gridColsClass =
    cols === 3 ? 'grid-cols-3' : cols === 4 ? 'grid-cols-4' : 'grid-cols-5';

  const cardMaxWidth =
    cols === 3
      ? 'max-w-[9.5rem] sm:max-w-[11rem]'
      : cols === 4
        ? 'max-w-[7.5rem] sm:max-w-[8.5rem]'
        : 'max-w-[6.25rem] sm:max-w-[7rem]';

  const tableMaxWidth =
    cols === 3 ? 'max-w-2xl' : cols === 4 ? 'max-w-3xl' : 'max-w-4xl';

  return { cols, gridColsClass, cardMaxWidth, tableMaxWidth };
}

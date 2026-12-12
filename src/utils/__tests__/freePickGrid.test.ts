import { describe, expect, it } from 'vitest';
import { getFreePickGridLayout } from '../freePickGrid';

describe('getFreePickGridLayout', () => {
  it('uses 3 columns up to 12 players', () => {
    expect(getFreePickGridLayout(1).cols).toBe(3);
    expect(getFreePickGridLayout(10).cols).toBe(3);
    expect(getFreePickGridLayout(12).cols).toBe(3);
    expect(getFreePickGridLayout(12).gridColsClass).toBe('grid-cols-3');
  });

  it('uses 4 columns for 13–20 players', () => {
    expect(getFreePickGridLayout(13).cols).toBe(4);
    expect(getFreePickGridLayout(20).cols).toBe(4);
    expect(getFreePickGridLayout(15).gridColsClass).toBe('grid-cols-4');
  });

  it('uses 5 columns for 21+', () => {
    expect(getFreePickGridLayout(21).cols).toBe(5);
    expect(getFreePickGridLayout(30).cols).toBe(5);
  });
});

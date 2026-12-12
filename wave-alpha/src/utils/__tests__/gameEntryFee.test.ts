import { describe, expect, it } from 'vitest';
import { resolveGameEntryFeePerPlayer, resolveGameEntryTierLabel } from '../gameEntryFee';

const prefs = {
  gameEntryUnitFee: 10000,
  gameEntryFee10: 10000,
  gameEntryFee12: 12000,
  gameEntryFee15: 15000,
};

describe('resolveGameEntryFeePerPlayer', () => {
  it('tiers by table size', () => {
    expect(resolveGameEntryFeePerPlayer(8, prefs)).toBe(10000);
    expect(resolveGameEntryFeePerPlayer(10, prefs)).toBe(10000);
    expect(resolveGameEntryFeePerPlayer(12, prefs)).toBe(12000);
    expect(resolveGameEntryFeePerPlayer(14, prefs)).toBe(12000);
    expect(resolveGameEntryFeePerPlayer(15, prefs)).toBe(15000);
  });
});

describe('resolveGameEntryTierLabel', () => {
  it('labels', () => {
    expect(resolveGameEntryTierLabel(10)).toBe('10');
    expect(resolveGameEntryTierLabel(13)).toBe('12');
    expect(resolveGameEntryTierLabel(20)).toBe('15');
  });
});

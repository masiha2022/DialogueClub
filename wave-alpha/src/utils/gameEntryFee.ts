import type { AppPreferences } from '../types/game';

/** Resolve per-player entry fee from table size and preferences. */
export function resolveGameEntryFeePerPlayer(
  playerCount: number,
  prefs: Pick<AppPreferences, 'gameEntryUnitFee' | 'gameEntryFee10' | 'gameEntryFee12' | 'gameEntryFee15'>
): number {
  const unit = Math.max(0, Math.round(prefs.gameEntryUnitFee ?? 0));
  const fee10 = Math.max(0, Math.round(prefs.gameEntryFee10 ?? unit));
  const fee12 = Math.max(0, Math.round(prefs.gameEntryFee12 ?? Math.round(unit * 1.2)));
  const fee15 = Math.max(0, Math.round(prefs.gameEntryFee15 ?? Math.round(unit * 1.5)));
  const n = Math.max(0, Math.floor(playerCount));
  if (n <= 10) return fee10;
  if (n <= 14) return fee12;
  return fee15;
}

export function resolveGameEntryTierLabel(playerCount: number): '10' | '12' | '15' {
  const n = Math.max(0, Math.floor(playerCount));
  if (n <= 10) return '10';
  if (n <= 14) return '12';
  return '15';
}

/** تاریخچه جلسات بازی — محلی */
export type GameSessionRecord = {
  id: string;
  scenarioName: string;
  playerCount: number;
  startedAt: number;
  endedAt?: number;
  summary?: string;
};

const KEY = 'godclub_session_history_v1';

export function loadSessionHistory(): GameSessionRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 100) : [];
  } catch {
    return [];
  }
}

export function pushSessionRecord(rec: GameSessionRecord): void {
  const list = loadSessionHistory();
  localStorage.setItem(KEY, JSON.stringify([rec, ...list].slice(0, 100)));
}

export function weeklyAttendanceStats(
  history: GameSessionRecord[],
  now = Date.now()
): { sessions: number; seats: number } {
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const recent = history.filter((h) => h.startedAt >= weekAgo);
  return {
    sessions: recent.length,
    seats: recent.reduce((s, h) => s + (h.playerCount || 0), 0),
  };
}

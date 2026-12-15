/** A player's record across games, kept in localStorage. Demo games never count. */
export interface GameStats {
  played: number;
  won: number;
  currentStreak: number;
  bestStreak: number;
}

const STORAGE_KEY = "solitaire-stats";

export function emptyStats(): GameStats {
  return { played: 0, won: 0, currentStreak: 0, bestStreak: 0 };
}

/** Add one finished game: a win extends the streak, a loss (or abandoned game) ends it. */
export function recordGame(stats: GameStats, won: boolean): GameStats {
  const currentStreak = won ? stats.currentStreak + 1 : 0;
  return {
    played: stats.played + 1,
    won: stats.won + (won ? 1 : 0),
    currentStreak,
    bestStreak: Math.max(stats.bestStreak, currentStreak),
  };
}

/** Whole-number win percentage; 0 before any game is played. */
export function winRate(stats: GameStats): number {
  return stats.played === 0 ? 0 : Math.round((stats.won / stats.played) * 100);
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0;
}

export function loadStats(): GameStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStats();
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return emptyStats();
    const { played, won, currentStreak, bestStreak } = parsed as Record<string, unknown>;
    if (![played, won, currentStreak, bestStreak].every(isCount)) return emptyStats();
    return {
      played: played as number,
      won: won as number,
      currentStreak: currentStreak as number,
      bestStreak: bestStreak as number,
    };
  } catch {
    return emptyStats();
  }
}

export function saveStats(stats: GameStats): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Storage full or disabled: the record just isn't kept this time.
  }
}

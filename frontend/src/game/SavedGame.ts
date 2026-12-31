import { KlondikeEngine } from "./Klondike";

/** The game in progress, kept in localStorage so a reload or closed tab doesn't lose it. */
export interface SavedGame {
  engine: KlondikeEngine;
  /** The demo played this deal at some point, so it can't count toward stats. */
  demoPlayed: boolean;
  /** This deal's result is already in the stats (it was won), so it mustn't count again. */
  resultRecorded: boolean;
  /** The game clock at the last move. Saves from before it was kept start again at 0. */
  seconds: number;
}

const STORAGE_KEY = "solitaire-game";

export function saveGame(game: SavedGame): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        engine: game.engine.toSnapshot(),
        demoPlayed: game.demoPlayed,
        resultRecorded: game.resultRecorded,
        seconds: game.seconds,
      }),
    );
  } catch {
    // Storage full or disabled: the game just isn't kept this time.
  }
}

/**
 * The saved game, or null when there is none worth resuming: nothing saved,
 * a save that doesn't parse, or a game that was already won.
 */
export function loadGame(): SavedGame | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const {
      engine: snapshot,
      demoPlayed,
      resultRecorded,
      seconds,
    } = parsed as Record<string, unknown>;
    const engine = KlondikeEngine.fromSnapshot(snapshot);
    if (!engine || engine.isWon()) return null;
    return {
      engine,
      demoPlayed: demoPlayed === true,
      resultRecorded: resultRecorded === true,
      seconds: Number.isInteger(seconds) && (seconds as number) >= 0 ? (seconds as number) : 0,
    };
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable.
  }
}

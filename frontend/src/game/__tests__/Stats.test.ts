import { describe, it, expect, beforeEach } from "vitest";
import { emptyStats, recordGame, winRate, loadStats, saveStats } from "../Stats";

describe("Stats", () => {
  beforeEach(() => localStorage.clear());

  it("counts wins and losses and tracks the current and best streak", () => {
    let stats = emptyStats();
    for (const won of [true, true, false, true, true, true, false]) {
      stats = recordGame(stats, won);
    }
    expect(stats).toEqual({ played: 7, won: 5, currentStreak: 0, bestStreak: 3 });

    stats = recordGame(stats, true);
    expect(stats.currentStreak).toBe(1);
    expect(stats.bestStreak).toBe(3);
  });

  it("rounds the win rate and reports 0% before any game", () => {
    expect(winRate(emptyStats())).toBe(0);
    expect(winRate({ played: 3, won: 2, currentStreak: 0, bestStreak: 1 })).toBe(67);
  });

  it("saves and loads the record", () => {
    const stats = { played: 4, won: 1, currentStreak: 1, bestStreak: 1 };
    saveStats(stats);
    expect(loadStats()).toEqual(stats);
  });

  it("starts fresh when nothing or something unreadable is stored", () => {
    expect(loadStats()).toEqual(emptyStats());

    localStorage.setItem("solitaire-stats", "{not json");
    expect(loadStats()).toEqual(emptyStats());

    localStorage.setItem("solitaire-stats", JSON.stringify({ played: "4", won: 1 }));
    expect(loadStats()).toEqual(emptyStats());

    localStorage.setItem(
      "solitaire-stats",
      JSON.stringify({ played: 2, won: -1, currentStreak: 0, bestStreak: 0 }),
    );
    expect(loadStats()).toEqual(emptyStats());
  });
});

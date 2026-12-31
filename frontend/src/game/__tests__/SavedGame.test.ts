import { describe, it, expect, beforeEach } from "vitest";
import { KlondikeEngine } from "../Klondike";
import { saveGame, loadGame, clearSavedGame } from "../SavedGame";
import { nearlyWonEngine } from "./fixtures";

// getState() copies piles but shares card objects, so serialize to compare.
const snap = (engine: KlondikeEngine) =>
  JSON.stringify({ ...engine.getState(), lastActionLog: [] });

/** Play a few real moves so the snapshot has history, a flipped card or two, and a redo. */
function playedEngine(): KlondikeEngine {
  const engine = new KlondikeEngine(1, false, 12345);
  for (let i = 0; i < 30; i++) {
    const moves = engine.findLegalMoves();
    if (moves.length > 0) engine.moveCard(moves[0].from, moves[0].to);
    else engine.drawFromStock();
  }
  engine.undo();
  return engine;
}

describe("engine snapshots", () => {
  it("rebuild the same position, settings and undo history", () => {
    const original = playedEngine();
    const restored = KlondikeEngine.fromSnapshot(
      JSON.parse(JSON.stringify(original.toSnapshot())),
    )!;

    expect(restored).not.toBeNull();
    expect(snap(restored)).toBe(snap(original));
    expect(restored.getSeed()).toBe(12345);
    expect(restored.getDrawCount()).toBe(1);

    // Redo and undo behave exactly as they would have before saving.
    expect(restored.redo()).toBe(original.redo());
    expect(snap(restored)).toBe(snap(original));
    while (original.undo()) expect(restored.undo()).toBe(true);
    expect(restored.undo()).toBe(false);
    expect(snap(restored)).toBe(snap(original));
    expect(restored.getState().moveCount).toBe(0);
  });

  it("are independent copies of the engine they came from", () => {
    const engine = new KlondikeEngine(3, true, 7);
    const snapshot = engine.toSnapshot();
    engine.drawFromStock();
    expect(snapshot.waste).toHaveLength(0);
    expect(snapshot.drawCount).toBe(3);
    expect(snapshot.vegasRules).toBe(true);
  });

  it("reject anything that isn't a whole, well-formed game", () => {
    const good = new KlondikeEngine(1, false, 99).toSnapshot();
    const broken = (change: (s: Record<string, unknown>) => void) => {
      const copy = JSON.parse(JSON.stringify(good));
      change(copy);
      return KlondikeEngine.fromSnapshot(copy);
    };

    expect(KlondikeEngine.fromSnapshot(good)).not.toBeNull();
    expect(KlondikeEngine.fromSnapshot(null)).toBeNull();
    expect(KlondikeEngine.fromSnapshot("game")).toBeNull();
    expect(broken((s) => (s.version = 2))).toBeNull();
    expect(broken((s) => (s.drawCount = 2))).toBeNull();
    expect(broken((s) => (s.stock as unknown[]).pop())).toBeNull();
    expect(
      broken((s) => {
        const stock = s.stock as Array<{ rank: string }>;
        stock[0] = { ...stock[1] };
      }),
    ).toBeNull();
    expect(broken((s) => (s.tableau as unknown[]).pop())).toBeNull();
    expect(broken((s) => (s.history = [{ from: { type: "stock" } }]))).toBeNull();
    expect(broken((s) => (s.moveCount = -1))).toBeNull();
  });
});

describe("saved game", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips through localStorage", () => {
    const engine = playedEngine();
    saveGame({ engine, demoPlayed: true, resultRecorded: false, seconds: 95 });

    const saved = loadGame()!;
    expect(saved).not.toBeNull();
    expect(snap(saved.engine)).toBe(snap(engine));
    expect(saved.demoPlayed).toBe(true);
    expect(saved.resultRecorded).toBe(false);
    expect(saved.seconds).toBe(95);

    clearSavedGame();
    expect(loadGame()).toBeNull();
  });

  it("from before the clock was kept still opens, with the clock at 0", () => {
    const engine = playedEngine();
    localStorage.setItem(
      "solitaire-game",
      JSON.stringify({ engine: engine.toSnapshot(), demoPlayed: false, resultRecorded: false }),
    );
    expect(snap(loadGame()!.engine)).toBe(snap(engine));
    expect(loadGame()!.seconds).toBe(0);
  });

  it("is ignored when missing, unreadable or already won", () => {
    expect(loadGame()).toBeNull();

    localStorage.setItem("solitaire-game", "{oops");
    expect(loadGame()).toBeNull();

    localStorage.setItem("solitaire-game", JSON.stringify({ engine: { version: 1 } }));
    expect(loadGame()).toBeNull();

    const won = nearlyWonEngine();
    won.moveCard({ type: "waste" }, { type: "foundation", index: 3 });
    expect(won.isWon()).toBe(true);
    saveGame({ engine: won, demoPlayed: false, resultRecorded: true, seconds: 300 });
    expect(loadGame()).toBeNull();
  });
});

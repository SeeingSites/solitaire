import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { nearlyWonEngine } from "../../game/__tests__/fixtures";

// The store reads localStorage when it is created, so each test imports a fresh
// copy of it, the way a page load would.
async function loadStore() {
  vi.resetModules();
  const { useGameStore } = await import("../useGameStore");
  return useGameStore;
}

type Store = Awaited<ReturnType<typeof loadStore>>;

/** Make any one move: a card move when there is one, otherwise a draw. */
function playOneMove(store: Store) {
  const { engine, moveCard, drawFromStock } = store.getState();
  const moves = engine.findLegalMoves();
  if (moves.length > 0) moveCard(moves[0].from, moves[0].to);
  else drawFromStock();
}

/** Swap in a game that is one move (king of spades, waste to foundation) from winning. */
function loadNearlyWonGame(store: Store) {
  const engine = nearlyWonEngine();
  store.setState({ engine, state: engine.getState(), dealSeed: engine.getSeed() });
}

const winningMove = () =>
  [{ type: "waste" as const }, { type: "foundation" as const, index: 3 }] as const;

describe("game store: saved game and record", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("{}"))),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("picks the game in progress back up after a reload", async () => {
    const first = await loadStore();
    first.getState().startGame(424242);
    for (let i = 0; i < 5; i++) playOneMove(first);
    first.getState().undo();
    const before = first.getState();

    const second = await loadStore();
    const after = second.getState();
    expect(after.dealSeed).toBe(424242);
    expect(after.state.moveCount).toBe(before.state.moveCount);
    expect(JSON.stringify(after.state.tableau)).toBe(JSON.stringify(before.state.tableau));
    expect(JSON.stringify(after.state.waste)).toBe(JSON.stringify(before.state.waste));

    // Undo history survives too, including the move that was just undone.
    after.redo();
    expect(second.getState().state.moveCount).toBe(before.state.moveCount + 1);
  });

  it("applies the latest Draw and Rules choices to a resumed game", async () => {
    const first = await loadStore();
    first.getState().startGame(5);
    playOneMove(first);
    first.getState().setDrawCount(3);
    first.getState().setVegasRules(true);

    const second = await loadStore();
    expect(second.getState().drawCount).toBe(3);
    expect(second.getState().engine.getDrawCount()).toBe(3);
    expect(second.getState().engine.getVegasRules()).toBe(true);
  });

  it("counts a win once, and a later new game doesn't turn it into a loss", async () => {
    const store = await loadStore();
    loadNearlyWonGame(store);

    store.getState().moveCard(...winningMove());
    expect(store.getState().state.isComplete).toBe(true);
    expect(store.getState().stats).toEqual({
      played: 1,
      won: 1,
      currentStreak: 1,
      bestStreak: 1,
    });

    store.getState().undo();
    store.getState().redo();
    expect(store.getState().stats.won).toBe(1);

    store.getState().startGame();
    expect(store.getState().stats.played).toBe(1);

    // And the record outlives the page.
    const reloaded = await loadStore();
    expect(reloaded.getState().stats.won).toBe(1);
  });

  it("counts abandoning a game with moves as a loss that ends the streak", async () => {
    const store = await loadStore();
    loadNearlyWonGame(store);
    store.getState().moveCard(...winningMove());
    store.getState().startGame();
    expect(store.getState().stats.currentStreak).toBe(1);

    playOneMove(store);
    store.getState().startGame();
    expect(store.getState().stats).toEqual({
      played: 2,
      won: 1,
      currentStreak: 0,
      bestStreak: 1,
    });
  });

  it("doesn't count a new game when no move was made", async () => {
    const store = await loadStore();
    store.getState().startGame();
    store.getState().startGame();
    playOneMove(store);
    store.getState().undo();
    store.getState().startGame();
    expect(store.getState().stats.played).toBe(0);
  });

  it("keeps the clock across a reload and resets it for a new deal", async () => {
    const first = await loadStore();
    playOneMove(first);
    for (let i = 0; i < 90; i++) first.getState().tick();
    playOneMove(first);

    const second = await loadStore();
    expect(second.getState().seconds).toBe(90);

    second.getState().startGame();
    expect(second.getState().seconds).toBe(0);

    // Undoing every move starts the clock over too.
    playOneMove(second);
    second.getState().tick();
    second.getState().undo();
    expect(second.getState().seconds).toBe(0);
  });

  it("keeps a game the demo played out of the record", async () => {
    vi.useFakeTimers();
    const store = await loadStore();

    // A player game that the demo takes over is not counted when abandoned...
    playOneMove(store);
    store.getState().startDemo();
    store.getState().stopDemo();
    store.getState().startGame();
    expect(store.getState().stats.played).toBe(0);

    // ...nor when the demo wins it, even if the player finishes it by hand.
    loadNearlyWonGame(store);
    store.getState().startDemo();
    store.getState().stopDemo();
    store.getState().undo();
    if (!store.getState().state.isComplete) store.getState().moveCard(...winningMove());
    store.getState().startGame();
    expect(store.getState().stats.played).toBe(0);

    // The next game the player plays alone counts again.
    loadNearlyWonGame(store);
    store.getState().moveCard(...winningMove());
    expect(store.getState().stats.won).toBe(1);
  });

  it("remembers that the demo played a resumed game", async () => {
    vi.useFakeTimers();
    const first = await loadStore();
    playOneMove(first);
    first.getState().startDemo();
    first.getState().stopDemo();

    const second = await loadStore();
    expect(second.getState().demoPlayed).toBe(true);
    playOneMove(second);
    second.getState().startGame();
    expect(second.getState().stats.played).toBe(0);
  });
});

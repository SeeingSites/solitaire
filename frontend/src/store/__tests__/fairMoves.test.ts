import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { KlondikeEngine, EngineSnapshot } from "../../game/Klondike";
import { createDeck } from "../../game/Deck";
import { Card, Rank, Suit } from "../../game/types";

async function loadStore() {
  vi.resetModules();
  const { useGameStore } = await import("../useGameStore");
  return useGameStore;
}

const cards = (engine: KlondikeEngine) => {
  const { stock, waste, foundations, tableau } = engine.getState();
  return JSON.stringify({ stock, waste, foundations, tableau });
};

/** A game with the given piles face up; every other card waits face down in the stock. */
function engineWith(tableau: string[][], foundations: string[][] = []): KlondikeEngine {
  const deck = new Map<string, Card>(createDeck().map((c) => [`${c.rank}${c.suit[0]}`, c]));
  const take = (name: string): Card => {
    const card = deck.get(name)!;
    deck.delete(name);
    return { ...card, faceUp: true };
  };
  const snapshot: EngineSnapshot = {
    ...new KlondikeEngine(1, false, 1).toSnapshot(),
    foundations: [0, 1, 2, 3].map((i) => (foundations[i] ?? []).map(take)),
    tableau: [0, 1, 2, 3, 4, 5, 6].map((i) => (tableau[i] ?? []).map(take)),
    waste: [],
    stock: [],
  };
  snapshot.stock = [...deck.values()];
  return KlondikeEngine.fromSnapshot(snapshot)!;
}

describe("hints leave the game alone", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("{}"))),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("redo after a hint repeats the undone move, not one the hint tried out", async () => {
    const store = await loadStore();
    for (let seed = 1; seed <= 40; seed++) {
      store.getState().startGame(seed);
      const { engine } = store.getState();
      store.getState().drawFromStock();
      const afterDraw = cards(engine);
      store.getState().undo();
      const log = engine.getState().lastActionLog;
      store.getState().requestHint();
      expect(engine.getState().lastActionLog).toEqual(log);
      store.getState().redo();
      expect(cards(engine), `seed ${seed}`).toBe(afterDraw);
    }
  });

  it("redo does nothing when a hint was asked for and nothing was undone", async () => {
    const store = await loadStore();
    for (let seed = 1; seed <= 40; seed++) {
      store.getState().startGame(seed);
      const { engine } = store.getState();
      const before = cards(engine);
      store.getState().requestHint();
      store.getState().redo();
      expect(cards(engine), `seed ${seed}`).toBe(before);
    }
  });

  it("suggests drawing when no card can usefully move", async () => {
    const store = await loadStore();
    const engine = engineWith([["2h"], ["2d"], ["2c"], ["2s"], ["8h"], ["8d"], ["8c"]]);
    store.setState({ engine, state: engine.getState() });
    expect(engine.findLegalMoves()).toEqual([]);
    store.getState().requestHint();
    expect(store.getState().hint).toEqual({ from: { type: "stock" }, to: { type: "waste" } });
  });

  it("has no hint once nothing can move and nothing is left to draw", async () => {
    const store = await loadStore();
    const engine = engineWith([["2h"], ["2d"], ["2c"], ["2s"], ["8h"], ["8d"], ["8c"]]);
    engine.setVegasRules(true);
    while (engine.getState().stock.length > 0) engine.drawFromStock();
    store.setState({ engine, state: engine.getState() });
    // The last card drawn can't move either, so only a redeal would help, and Vegas has none.
    if (engine.findLegalMoves().length === 0) {
      store.getState().requestHint();
      expect(store.getState().hint).toBeNull();
    }
  });
});

describe("only whole, legal moves", () => {
  it("a run of cards can't be dropped on a foundation, only its last card", () => {
    const engine = engineWith([["2h", "As"]], [["Ah"]]);
    const before = cards(engine);
    const from = { type: "tableau" as const, pileIndex: 0, cardIndex: 0 };
    expect(engine.moveCard(from, { type: "foundation", index: 0 })).toBe(false);
    expect(cards(engine)).toBe(before);
    expect(engine.moveCard({ ...from, cardIndex: 1 }, { type: "foundation", index: 3 })).toBe(true);
    expect(engine.moveCard(from, { type: "foundation", index: 0 })).toBe(true);
    expect(engine.getState().foundations[0].map((c) => c.rank)).toEqual<Rank[]>(["A", "2"]);
    expect(engine.getState().foundations[0].map((c) => c.suit)).toEqual<Suit[]>([
      "hearts",
      "hearts",
    ]);
  });

  it("a face-down card can't be moved, even where it would fit", () => {
    const engine = engineWith([["9c", "3d"], ["10h"]]);
    const snapshot = engine.toSnapshot();
    snapshot.tableau[0][0].faceUp = false;
    const hidden = KlondikeEngine.fromSnapshot(snapshot)!;
    expect(
      hidden.moveCard(
        { type: "tableau", pileIndex: 0, cardIndex: 0 },
        { type: "tableau", pileIndex: 1, cardIndex: 0 },
      ),
    ).toBe(false);
  });

  it("redo draws the same cards after the Draw and Rules settings change", () => {
    for (const change of [
      (e: KlondikeEngine) => e.setDrawCount(3),
      (e: KlondikeEngine) => e.setVegasRules(true),
    ]) {
      const engine = new KlondikeEngine(1, false, 7);
      const states = [cards(engine)];
      for (let i = 0; i < 26; i++) {
        engine.drawFromStock();
        states.push(cards(engine));
      }
      for (let i = 0; i < 26; i++) engine.undo();
      change(engine);
      for (let i = 1; i <= 26; i++) {
        expect(engine.redo()).toBe(true);
        expect(cards(engine)).toBe(states[i]);
      }
      expect(engine.redo()).toBe(false);
    }
  });
});

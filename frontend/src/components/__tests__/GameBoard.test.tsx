import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import GameBoard from "../GameBoard";
import { KlondikeEngine } from "../../game/Klondike";
import { Card, Rank, Suit } from "../../game/types";
import { RANKS, SUITS } from "../../game/constants";
import { nearlyWonEngine } from "../../game/__tests__/fixtures";
import { useGameStore } from "../../store/useGameStore";

function load(engine: KlondikeEngine) {
  useGameStore.getState().startGame();
  useGameStore.setState({ engine, state: engine.getState(), selectedCard: null });
}

const card = (rank: Rank, suit: Suit, faceUp = true): Card => ({
  id: `${rank}-${suit}`,
  rank,
  suit,
  faceUp,
});

/** Lay out the named piles and put every other card face down in the stock. */
function engineWith(piles: { waste?: Card[]; tableau?: Card[][]; hearts?: Card[] }) {
  const tableau = Array.from({ length: 7 }, (_, i) => piles.tableau?.[i] ?? []);
  const placed = new Set(
    [...(piles.waste ?? []), ...(piles.hearts ?? []), ...tableau.flat()].map((c) => c.id),
  );
  const stock = SUITS.flatMap((suit) => RANKS.map((rank) => card(rank, suit, false))).filter(
    (c) => !placed.has(c.id),
  );
  const engine = KlondikeEngine.fromSnapshot({
    ...new KlondikeEngine(1, false, 1).toSnapshot(),
    stock,
    waste: piles.waste ?? [],
    foundations: [piles.hearts ?? [], [], [], []],
    tableau,
  });
  if (!engine) throw new Error("bad test position");
  return engine;
}

describe("GameBoard", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("moves a tapped king to a tapped empty pile", () => {
    load(engineWith({ tableau: [[], [card("K", "spades")]] }));
    render(<GameBoard />);

    // With nothing selected, an empty pile does nothing.
    fireEvent.click(screen.getByRole("group", { name: /Tableau pile 1, empty/ }));
    expect(useGameStore.getState().selectedCard).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /King of spades/ }));
    fireEvent.click(screen.getByRole("group", { name: /Tableau pile 1, empty/ }));
    expect(useGameStore.getState().state.tableau[0].map((c) => c.id)).toEqual(["K-spades"]);
  });

  it("plays one card, not two, when the pile's top card is tapped", () => {
    load(
      engineWith({
        hearts: [card("A", "hearts")],
        waste: [card("3", "hearts"), card("2", "hearts")],
      }),
    );
    render(<GameBoard />);
    fireEvent.click(screen.getByRole("button", { name: /2 of hearts/ }));
    fireEvent.click(screen.getByRole("button", { name: /Ace of hearts/ }));
    const { state } = useGameStore.getState();
    expect(state.foundations[0]).toHaveLength(2);
    expect(state.waste).toHaveLength(1);
  });

  it("runs the clock while playing and stops it when the game is won", () => {
    load(nearlyWonEngine());
    useGameStore.setState((s) => ({ state: { ...s.state, moveCount: 3 } }));
    render(<GameBoard />);
    act(() => vi.advanceTimersByTime(5000));
    expect(useGameStore.getState().seconds).toBe(5);

    act(() => {
      useGameStore.getState().moveCard({ type: "waste" }, { type: "foundation", index: 3 });
    });
    act(() => vi.advanceTimersByTime(20000));
    expect(useGameStore.getState().state.isComplete).toBe(true);
    expect(useGameStore.getState().seconds).toBe(5);
  });
});

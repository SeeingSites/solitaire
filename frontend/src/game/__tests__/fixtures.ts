import { KlondikeEngine } from "../Klondike";
import { FOUNDATION_SUITS, RANKS } from "../constants";
import { Card } from "../types";

/** A game one move from winning: every card on its foundation but the king of spades, in the waste. */
export function nearlyWonEngine(): KlondikeEngine {
  const snapshot = new KlondikeEngine(1, false, 1).toSnapshot();
  const cards: Card[] = [
    ...snapshot.stock,
    ...snapshot.waste,
    ...snapshot.foundations.flat(),
    ...snapshot.tableau.flat(),
  ].map((card) => ({ ...card, faceUp: true }));
  const find = (suit: string, rank: string) =>
    cards.find((card) => card.suit === suit && card.rank === rank)!;

  snapshot.foundations = FOUNDATION_SUITS.map((suit) =>
    RANKS.filter((rank) => !(suit === "spades" && rank === "K")).map((rank) => find(suit, rank)),
  );
  snapshot.waste = [find("spades", "K")];
  snapshot.stock = [];
  snapshot.tableau = [[], [], [], [], [], [], []];
  return KlondikeEngine.fromSnapshot(snapshot)!;
}

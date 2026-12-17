import { Card, CardLocation, Rank } from "./types";
import { FOUNDATION_SUITS } from "./constants";

// Spoken names for cards and piles, used as accessible labels for keyboard and
// screen-reader play.

const RANK_NAMES: Record<Rank, string> = {
  A: "Ace",
  "2": "2",
  "3": "3",
  "4": "4",
  "5": "5",
  "6": "6",
  "7": "7",
  "8": "8",
  "9": "9",
  "10": "10",
  J: "Jack",
  Q: "Queen",
  K: "King",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const cardCount = (n: number) => (n === 1 ? "1 card" : `${n} cards`);

/** "7 of hearts", "Queen of spades". */
export function cardName(card: Pick<Card, "rank" | "suit">): string {
  return `${RANK_NAMES[card.rank]} of ${card.suit}`;
}

/** The label of a card the player can see: "7 of hearts, face up". */
export function faceUpCardLabel(card: Pick<Card, "rank" | "suit">): string {
  return `${cardName(card)}, face up`;
}

function topCardText(cards: Card[]): string {
  return `${cardName(cards[cards.length - 1])} on top`;
}

/** "Tableau pile 3, 4 cards, 3 face down, 7 of hearts on top". */
export function tableauPileLabel(pileIndex: number, cards: Card[]): string {
  const name = `Tableau pile ${pileIndex + 1}`;
  if (cards.length === 0) return `${name}, empty`;
  const parts = [name, cardCount(cards.length)];
  const faceDown = cards.filter((c) => !c.faceUp).length;
  if (faceDown > 0) parts.push(`${faceDown} face down`);
  parts.push(topCardText(cards));
  return parts.join(", ");
}

/** "Hearts foundation, empty" or "Hearts foundation, 2 cards, 2 of hearts on top". */
export function foundationLabel(index: number, cards: Card[]): string {
  const name = `${capitalize(FOUNDATION_SUITS[index])} foundation`;
  if (cards.length === 0) return `${name}, empty`;
  return `${name}, ${cardCount(cards.length)}, ${topCardText(cards)}`;
}

/** "Waste pile, empty" or "Waste pile, 3 cards, 7 of hearts on top". */
export function wasteLabel(cards: Card[]): string {
  if (cards.length === 0) return "Waste pile, empty";
  return `Waste pile, ${cardCount(cards.length)}, ${topCardText(cards)}`;
}

/** "Stock, 24 cards" or "Stock, empty". */
export function stockLabel(count: number): string {
  return count === 0 ? "Stock, empty" : `Stock, ${cardCount(count)}`;
}

/** Where a card can be moved to: "tableau pile 3", "hearts foundation", "the waste pile". */
export function placeName(location: CardLocation): string {
  switch (location.type) {
    case "tableau":
      return `tableau pile ${location.pileIndex + 1}`;
    case "foundation":
      return `the ${FOUNDATION_SUITS[location.index]} foundation`;
    case "waste":
      return "the waste pile";
    case "stock":
      return "the stock";
  }
}

import { describe, it, expect } from "vitest";
import {
  cardName,
  faceUpCardLabel,
  tableauPileLabel,
  foundationLabel,
  wasteLabel,
  stockLabel,
  placeName,
} from "../labels";
import { Card } from "../types";

const card = (rank: Card["rank"], suit: Card["suit"], faceUp = true): Card => ({
  id: `${rank}-${suit}`,
  rank,
  suit,
  faceUp,
});

describe("labels", () => {
  it("names cards with full rank names", () => {
    expect(cardName(card("A", "spades"))).toBe("Ace of spades");
    expect(cardName(card("7", "hearts"))).toBe("7 of hearts");
    expect(cardName(card("Q", "diamonds"))).toBe("Queen of diamonds");
    expect(faceUpCardLabel(card("K", "clubs"))).toBe("King of clubs, face up");
  });

  it("describes tableau piles", () => {
    expect(tableauPileLabel(0, [])).toBe("Tableau pile 1, empty");
    expect(tableauPileLabel(2, [card("4", "clubs", false), card("7", "hearts")])).toBe(
      "Tableau pile 3, 2 cards, 1 face down, 7 of hearts on top",
    );
    expect(tableauPileLabel(6, [card("9", "spades")])).toBe(
      "Tableau pile 7, 1 card, 9 of spades on top",
    );
  });

  it("describes foundations, waste and stock", () => {
    expect(foundationLabel(0, [])).toBe("Hearts foundation, empty");
    expect(foundationLabel(3, [card("A", "spades"), card("2", "spades")])).toBe(
      "Spades foundation, 2 cards, 2 of spades on top",
    );
    expect(wasteLabel([])).toBe("Waste pile, empty");
    expect(wasteLabel([card("J", "diamonds")])).toBe("Waste pile, 1 card, Jack of diamonds on top");
    expect(stockLabel(0)).toBe("Stock, empty");
    expect(stockLabel(24)).toBe("Stock, 24 cards");
  });

  it("names move targets", () => {
    expect(placeName({ type: "tableau", pileIndex: 4, cardIndex: 0 })).toBe("tableau pile 5");
    expect(placeName({ type: "foundation", index: 1 })).toBe("the diamonds foundation");
    expect(placeName({ type: "waste" })).toBe("the waste pile");
    expect(placeName({ type: "stock" })).toBe("the stock");
  });
});

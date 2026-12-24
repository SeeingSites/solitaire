import { SolitaireEngine, SolitaireState, Card, CardLocation, MoveRecord } from "./types";
import { createDeck, shuffleDeck, canStackOnTableau, canStackOnFoundation } from "./Deck";
import { FOUNDATION_SUITS, SUITS, RANKS } from "./constants";

/** Everything needed to rebuild an engine mid-game, undo history included. JSON-safe. */
export interface EngineSnapshot {
  version: 1;
  seed: number;
  drawCount: 1 | 3;
  vegasRules: boolean;
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  history: MoveRecord[];
  future: MoveRecord[];
  moveCount: number;
  lastActionLog: string[];
}

export class KlondikeEngine implements SolitaireEngine {
  variant = "klondike" as const;

  private stock: Card[] = [];
  private waste: Card[] = [];
  private foundations: Card[][] = [[], [], [], []];
  private tableau: Card[][] = [[], [], [], [], [], [], []];
  private history: MoveRecord[] = [];
  private future: MoveRecord[] = [];
  private moveCount = 0;
  private lastActionLog: string[] = [];
  private drawCount: 1 | 3 = 1;
  private vegasRules = false;
  private seed: number;

  constructor(drawCount: 1 | 3 = 1, vegasRules = false, seed?: number) {
    this.drawCount = drawCount;
    this.vegasRules = vegasRules;
    this.seed = seed ?? Math.floor(Math.random() * 1_000_000_000);
    this.initGame();
  }

  getSeed(): number {
    return this.seed;
  }

  setDrawCount(count: 1 | 3): void {
    this.drawCount = count;
  }

  getDrawCount(): 1 | 3 {
    return this.drawCount;
  }

  setVegasRules(enabled: boolean): void {
    this.vegasRules = enabled;
  }

  getVegasRules(): boolean {
    return this.vegasRules;
  }

  initGame(seed?: number): void {
    if (seed !== undefined) this.seed = seed;
    this.stock = shuffleDeck(createDeck(), this.seed);
    this.waste = [];
    this.foundations = [[], [], [], []];
    this.tableau = [[], [], [], [], [], [], []];
    this.history = [];
    this.future = [];
    this.moveCount = 0;
    this.lastActionLog = [];

    // Deal cards to tableau
    for (let i = 0; i < 7; i++) {
      for (let j = i; j < 7; j++) {
        const card = this.stock.pop();
        if (card) {
          card.faceUp = j === i;
          this.tableau[j].push(card);
        }
      }
    }

    this.log(`Game started (seed ${this.seed})`);
  }

  /** A deep, JSON-safe copy of the whole game, for saving it between visits. */
  toSnapshot(): EngineSnapshot {
    const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
    return {
      version: 1,
      seed: this.seed,
      drawCount: this.drawCount,
      vegasRules: this.vegasRules,
      stock: copy(this.stock),
      waste: copy(this.waste),
      foundations: copy(this.foundations),
      tableau: copy(this.tableau),
      history: copy(this.history),
      future: copy(this.future),
      moveCount: this.moveCount,
      lastActionLog: [...this.lastActionLog],
    };
  }

  /**
   * Rebuild an engine from a saved snapshot. Returns null for anything that is
   * not a well-formed game (old format, hand-edited, truncated), so a bad save
   * can only ever cost the saved game, never break the app.
   */
  static fromSnapshot(data: unknown): KlondikeEngine | null {
    if (!isSnapshot(data)) return null;
    const engine = new KlondikeEngine(data.drawCount, data.vegasRules, data.seed);
    const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
    engine.stock = copy(data.stock);
    engine.waste = copy(data.waste);
    engine.foundations = copy(data.foundations);
    engine.tableau = copy(data.tableau);
    engine.history = copy(data.history);
    engine.future = copy(data.future);
    engine.moveCount = data.moveCount;
    engine.lastActionLog = [...data.lastActionLog];
    return engine;
  }

  getState(): SolitaireState {
    return {
      stock: [...this.stock],
      waste: [...this.waste],
      foundations: this.foundations.map((pile) => [...pile]),
      tableau: this.tableau.map((pile) => [...pile]),
      moveCount: this.moveCount,
      isComplete: this.isWon(),
      lastActionLog: [...this.lastActionLog],
    };
  }

  drawFromStock(): boolean {
    const move = this.applyDraw();
    if (!move) return false;
    this.history.push(move);
    this.future = [];
    this.moveCount++;
    return true;
  }

  /**
   * Draw up to drawCount cards. In Vegas rules, waste is never recycled.
   * Redo passes the draw it repeats, so it takes the same cards even if the
   * Draw or Rules setting has changed since.
   */
  private applyDraw(repeat?: MoveRecord): MoveRecord | null {
    if (this.stock.length === 0 && this.waste.length === 0) return null;

    // Vegas: no redeals — once stock is empty you cannot recycle waste
    if (this.vegasRules && !repeat && this.stock.length === 0) return null;

    const reshuffled = this.stock.length === 0;
    if (reshuffled) {
      this.stock = this.waste.reverse().map((card) => ({ ...card, faceUp: false }));
      this.waste = [];
      this.log("Reshuffled waste into stock");
    }

    const drawn: Card[] = [];
    const toDraw = Math.min(repeat?.cardCount ?? this.drawCount, this.stock.length);
    for (let i = 0; i < toDraw; i++) {
      const card = this.stock.pop()!;
      card.faceUp = true;
      this.waste.push(card);
      drawn.push({ ...card });
    }

    if (drawn.length === 0) return null;

    this.log(`Drew ${drawn.length} card${drawn.length > 1 ? "s" : ""}`);
    return {
      card: drawn[drawn.length - 1],
      from: { type: "stock" },
      to: { type: "waste" },
      cardCount: drawn.length,
      ...(reshuffled && { reshuffled: true }),
    };
  }

  private undoDraw(move: MoveRecord): void {
    const count = move.cardCount || 1;
    const returned: Card[] = [];
    for (let i = 0; i < count; i++) {
      if (this.waste.length === 0) break;
      const card = this.waste.pop()!;
      card.faceUp = false;
      returned.push(card);
    }
    for (let i = returned.length - 1; i >= 0; i--) {
      this.stock.push(returned[i]);
    }
    if (move.reshuffled) {
      this.waste = this.stock.reverse().map((c) => ({ ...c, faceUp: true }));
      this.stock = [];
    }
  }

  moveCard(from: CardLocation, to: CardLocation): boolean {
    const cards = this.getCardsAtLocation(from);
    if (!cards || cards.length === 0) return false;

    const card = cards[0];

    if (cards.some((c) => !c.faceUp)) return false;
    // Foundations take one card at a time, never a run.
    if (to.type === "foundation" && cards.length > 1) return false;
    if (!this.isValidMove(card, to)) return false;

    const move: MoveRecord = {
      card: { ...card },
      from: { ...from },
      to: { ...to },
      cardCount: cards.length,
    };

    this.removeCardsFromLocation(from, cards.length);
    this.addCardsToLocation(to, cards);

    if (from.type === "tableau") {
      const sourcePile = this.tableau[from.pileIndex];
      if (sourcePile.length > 0) {
        const topCard = sourcePile[sourcePile.length - 1];
        if (!topCard.faceUp) {
          topCard.faceUp = true;
          move.flippedCard = { ...topCard };
        }
      }
    }

    this.history.push(move);
    this.future = [];
    this.moveCount++;
    this.log(`Moved ${card.rank}${card.suit[0].toUpperCase()} to ${this.getLocationName(to)}`);
    return true;
  }

  /**
   * The game as it would be after a move, or null if the move isn't legal. The game itself,
   * its redo list and its log stay as they were, so the AI can try moves out.
   */
  tryMove(move: { from: CardLocation; to: CardLocation }): SolitaireState | null {
    const future = this.future;
    const log = [...this.lastActionLog];
    if (!this.moveCard(move.from, move.to)) return null;
    const result = this.getState();
    this.undo();
    this.future = future;
    this.lastActionLog = log;
    return { ...result, lastActionLog: [] };
  }

  autoComplete(): boolean {
    let moved = true;
    while (moved) {
      moved = false;

      if (this.waste.length > 0) {
        const card = this.waste[this.waste.length - 1];
        for (let i = 0; i < 4; i++) {
          if (this.isValidMove(card, { type: "foundation", index: i })) {
            this.moveCard({ type: "waste" }, { type: "foundation", index: i });
            moved = true;
            break;
          }
        }
      }

      for (let i = 0; i < 7; i++) {
        const pile = this.tableau[i];
        if (pile.length > 0) {
          const card = pile[pile.length - 1];
          for (let j = 0; j < 4; j++) {
            if (this.isValidMove(card, { type: "foundation", index: j })) {
              this.moveCard(
                { type: "tableau", pileIndex: i, cardIndex: pile.length - 1 },
                { type: "foundation", index: j },
              );
              moved = true;
              break;
            }
          }
        }
      }
    }
    return this.isWon();
  }

  canAutoComplete(): boolean {
    if (this.waste.length > 0) {
      const card = this.waste[this.waste.length - 1];
      for (let i = 0; i < 4; i++) {
        if (this.isValidMove(card, { type: "foundation", index: i })) {
          return true;
        }
      }
    }

    for (let i = 0; i < 7; i++) {
      const pile = this.tableau[i];
      if (pile.length > 0) {
        const card = pile[pile.length - 1];
        for (let j = 0; j < 4; j++) {
          if (this.isValidMove(card, { type: "foundation", index: j })) {
            return true;
          }
        }
      }
    }
    return false;
  }

  isWon(): boolean {
    return this.foundations.every((pile) => pile.length === 13);
  }

  findLegalMoves(): Array<{ from: CardLocation; to: CardLocation }> {
    const moves: Array<{ from: CardLocation; to: CardLocation }> = [];

    if (this.waste.length > 0) {
      const wasteCard = this.waste[this.waste.length - 1];
      const from: CardLocation = { type: "waste" };

      for (let i = 0; i < 4; i++) {
        if (this.isValidMove(wasteCard, { type: "foundation", index: i })) {
          moves.push({ from, to: { type: "foundation", index: i } });
        }
      }

      for (let i = 0; i < 7; i++) {
        if (this.isValidMove(wasteCard, { type: "tableau", pileIndex: i, cardIndex: 0 })) {
          moves.push({ from, to: { type: "tableau", pileIndex: i, cardIndex: 0 } });
        }
      }
    }

    for (let i = 0; i < 7; i++) {
      const pile = this.tableau[i];
      let firstFaceUp = -1;
      for (let j = 0; j < pile.length; j++) {
        if (pile[j].faceUp) {
          firstFaceUp = j;
          break;
        }
      }

      if (firstFaceUp === -1) continue;

      const topCard = pile[pile.length - 1];
      for (let f = 0; f < 4; f++) {
        if (this.isValidMove(topCard, { type: "foundation", index: f })) {
          moves.push({
            from: { type: "tableau", pileIndex: i, cardIndex: pile.length - 1 },
            to: { type: "foundation", index: f },
          });
        }
      }

      for (let cardIdx = firstFaceUp; cardIdx < pile.length; cardIdx++) {
        const movingCard = pile[cardIdx];

        if (!this.isValidSubsequence(pile, cardIdx)) continue;

        for (let j = 0; j < 7; j++) {
          if (i === j) continue;
          if (this.isValidMove(movingCard, { type: "tableau", pileIndex: j, cardIndex: 0 })) {
            moves.push({
              from: { type: "tableau", pileIndex: i, cardIndex: cardIdx },
              to: { type: "tableau", pileIndex: j, cardIndex: 0 },
            });
          }
        }
      }
    }

    return moves;
  }

  private isValidSubsequence(pile: Card[], startIdx: number): boolean {
    for (let k = startIdx + 1; k < pile.length; k++) {
      if (!canStackOnTableau(pile[k], pile[k - 1])) {
        return false;
      }
    }
    return true;
  }

  getHistory(): MoveRecord[] {
    return [...this.history];
  }

  undo(): boolean {
    if (this.history.length === 0) return false;

    const move = this.history.pop()!;

    if (move.from.type === "stock") {
      this.undoDraw(move);
      this.future.push(move);
      this.moveCount--;
      this.log(`Undid draw`);
      return true;
    }

    const movedCards = this.getLastNCardsFromLocation(move.to, move.cardCount);

    switch (move.to.type) {
      case "stock":
        this.stock.splice(this.stock.length - move.cardCount, move.cardCount);
        break;
      case "waste":
        this.waste.splice(this.waste.length - move.cardCount, move.cardCount);
        break;
      case "foundation":
        this.foundations[move.to.index].splice(
          this.foundations[move.to.index].length - move.cardCount,
          move.cardCount,
        );
        break;
      case "tableau":
        this.tableau[move.to.pileIndex].splice(
          this.tableau[move.to.pileIndex].length - move.cardCount,
          move.cardCount,
        );
        break;
    }

    if (move.from.type === "tableau") {
      this.tableau[move.from.pileIndex].splice(move.from.cardIndex, 0, ...movedCards);
    } else if (move.from.type === "foundation") {
      this.foundations[move.from.index].push(...movedCards);
    } else if (move.from.type === "waste") {
      this.waste.push(...movedCards);
    }

    if (move.flippedCard && move.from.type === "tableau") {
      const sourcePile = this.tableau[move.from.pileIndex];
      const flipIndex = move.from.cardIndex - 1;
      if (flipIndex >= 0 && flipIndex < sourcePile.length) {
        sourcePile[flipIndex].faceUp = false;
      }
    }

    this.future.push(move);
    this.moveCount--;
    this.log(`Undid move`);
    return true;
  }

  redo(): boolean {
    if (this.future.length === 0) return false;

    const move = this.future.pop()!;

    if (move.from.type === "stock") {
      const redone = this.applyDraw(move);
      if (!redone) return false;
      this.history.push(redone);
      this.moveCount++;
      this.log(`Redid draw`);
      return true;
    }

    const cards = this.getCardsAtLocation(move.from);
    if (!cards || cards.length === 0) return false;

    this.removeCardsFromLocation(move.from, move.cardCount);
    this.addCardsToLocation(move.to, cards);

    if (move.from.type === "tableau") {
      const sourcePile = this.tableau[move.from.pileIndex];
      if (sourcePile.length > 0) {
        const topCard = sourcePile[sourcePile.length - 1];
        if (!topCard.faceUp) {
          topCard.faceUp = true;
        }
      }
    }

    this.history.push(move);
    this.moveCount++;
    this.log(`Redid move`);
    return true;
  }

  private isValidMove(card: Card, to: CardLocation): boolean {
    switch (to.type) {
      case "foundation":
        return canStackOnFoundation(card, this.foundations[to.index], FOUNDATION_SUITS[to.index]);
      case "tableau": {
        const targetPile = this.tableau[to.pileIndex];
        if (targetPile.length === 0) {
          return card.rank === "K";
        }
        return canStackOnTableau(card, targetPile[targetPile.length - 1]);
      }
      case "waste":
        return false;
      case "stock":
        return false;
      default:
        return false;
    }
  }

  private getCardsAtLocation(location: CardLocation): Card[] | null {
    switch (location.type) {
      case "stock":
        return this.stock.length > 0 ? [this.stock[this.stock.length - 1]] : null;
      case "waste":
        return this.waste.length > 0 ? [this.waste[this.waste.length - 1]] : null;
      case "foundation":
        return this.foundations[location.index].length > 0
          ? [this.foundations[location.index][this.foundations[location.index].length - 1]]
          : null;
      case "tableau": {
        const pile = this.tableau[location.pileIndex];
        if (location.cardIndex >= pile.length) return null;
        return pile.slice(location.cardIndex);
      }
      default:
        return null;
    }
  }

  private getLastNCardsFromLocation(location: CardLocation, count: number): Card[] {
    switch (location.type) {
      case "stock":
        return this.stock.slice(this.stock.length - count);
      case "waste":
        return this.waste.slice(this.waste.length - count);
      case "foundation":
        return this.foundations[location.index].slice(
          this.foundations[location.index].length - count,
        );
      case "tableau":
        return this.tableau[location.pileIndex].slice(
          this.tableau[location.pileIndex].length - count,
        );
      default:
        return [];
    }
  }

  private removeCardsFromLocation(location: CardLocation, count: number): void {
    switch (location.type) {
      case "stock":
        this.stock.splice(this.stock.length - count, count);
        break;
      case "waste":
        this.waste.splice(this.waste.length - count, count);
        break;
      case "foundation":
        this.foundations[location.index].splice(
          this.foundations[location.index].length - count,
          count,
        );
        break;
      case "tableau":
        this.tableau[location.pileIndex].splice(location.cardIndex, count);
        break;
    }
  }

  private addCardsToLocation(location: CardLocation, cards: Card[]): void {
    switch (location.type) {
      case "foundation":
        this.foundations[location.index].push(...cards);
        break;
      case "tableau":
        this.tableau[location.pileIndex].push(...cards);
        break;
      case "waste":
        this.waste.push(...cards);
        break;
      case "stock":
        this.stock.push(...cards);
        break;
    }
  }

  private getLocationName(location: CardLocation): string {
    switch (location.type) {
      case "stock":
        return "stock";
      case "waste":
        return "waste";
      case "foundation":
        return "foundation";
      case "tableau":
        return `tableau ${location.pileIndex + 1}`;
    }
  }

  private log(message: string): void {
    this.lastActionLog.unshift(message);
    if (this.lastActionLog.length > 8) {
      this.lastActionLog.pop();
    }
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCard(value: unknown): value is Card {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.faceUp === "boolean" &&
    (SUITS as readonly unknown[]).includes(value.suit) &&
    (RANKS as readonly unknown[]).includes(value.rank)
  );
}

function isCardList(value: unknown): value is Card[] {
  return Array.isArray(value) && value.every(isCard);
}

function isPileList(value: unknown, length: number): value is Card[][] {
  return Array.isArray(value) && value.length === length && value.every(isCardList);
}

function isIndex(value: unknown, size: number): boolean {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < size;
}

function isLocation(value: unknown): value is CardLocation {
  if (!isObject(value)) return false;
  switch (value.type) {
    case "stock":
    case "waste":
      return true;
    case "foundation":
      return isIndex(value.index, 4);
    case "tableau":
      return isIndex(value.pileIndex, 7) && isIndex(value.cardIndex, 52);
    default:
      return false;
  }
}

function isMoveRecord(value: unknown): value is MoveRecord {
  return (
    isObject(value) &&
    isCard(value.card) &&
    isLocation(value.from) &&
    isLocation(value.to) &&
    isIndex(value.cardCount, 53) &&
    (value.flippedCard === undefined || isCard(value.flippedCard)) &&
    (value.reshuffled === undefined || typeof value.reshuffled === "boolean")
  );
}

function isSnapshot(value: unknown): value is EngineSnapshot {
  if (!isObject(value) || value.version !== 1) return false;
  if (!Number.isInteger(value.seed)) return false;
  if (value.drawCount !== 1 && value.drawCount !== 3) return false;
  if (typeof value.vegasRules !== "boolean") return false;
  if (!isCardList(value.stock) || !isCardList(value.waste)) return false;
  if (!isPileList(value.foundations, 4) || !isPileList(value.tableau, 7)) return false;
  if (!Array.isArray(value.history) || !value.history.every(isMoveRecord)) return false;
  if (!Array.isArray(value.future) || !value.future.every(isMoveRecord)) return false;
  if (!Array.isArray(value.lastActionLog)) return false;
  if (!value.lastActionLog.every((line) => typeof line === "string")) return false;
  if (!Number.isInteger(value.moveCount) || (value.moveCount as number) < 0) return false;

  // Exactly one of each of the 52 cards, wherever they are.
  const cards = [
    ...value.stock,
    ...value.waste,
    ...value.foundations.flat(),
    ...value.tableau.flat(),
  ];
  if (cards.length !== 52) return false;
  return new Set(cards.map((card) => `${card.suit}-${card.rank}`)).size === 52;
}

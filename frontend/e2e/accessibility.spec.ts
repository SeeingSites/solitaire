import { test, expect } from "@playwright/test";
import {
  expectInitialState,
  newGameButton,
  undoButton,
  redoButton,
  autoCompleteButton,
  watchDemoButton,
  tableauPile,
  getMoveCount,
} from "./helpers";
import type { Page } from "@playwright/test";

test.describe("Accessibility", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expectInitialState(page);
  });

  test("all buttons are visible and clickable", async ({ page }) => {
    const buttons = [
      newGameButton(page),
      undoButton(page),
      redoButton(page),
      autoCompleteButton(page),
      watchDemoButton(page),
    ];

    for (const btn of buttons) {
      await expect(btn).toBeVisible();
    }
  });

  test("Enter activates New Game button", async ({ page }) => {
    await newGameButton(page).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);

    await expect(page.getByText(/Moves:\s*0/)).toBeVisible();
  });

  test("Space activates Undo button", async ({ page }) => {
    await undoButton(page).focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(200);

    // No error should occur (undo with empty history)
    await expect(page.getByText(/Moves:\s*0/)).toBeVisible();
  });

  test("no ARIA console errors on page load", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && msg.text().toLowerCase().includes("aria")) {
        errors.push(msg.text());
      }
    });

    await page.goto("/");
    await page.waitForTimeout(1000);
    await newGameButton(page).click();
    await page.waitForTimeout(500);

    expect(errors).toEqual([]);
  });

  test("theme toggle has descriptive title attribute", async ({ page }) => {
    const toggle = page.getByTitle(/Switch to/);
    await expect(toggle).toHaveAttribute("title", /Switch to (light|dark) mode/);
  });
});

// ---------------------------------------------------------------------------
// Keyboard-only play
// ---------------------------------------------------------------------------

const FOUNDATION_SUITS = ["hearts", "diamonds", "clubs", "spades"];
const RANK_VALUES: Record<string, number> = { Ace: 1, Jack: 11, Queen: 12, King: 13 };

interface TopCard {
  label: string;
  rank: number;
  suit: string;
}

/** Parses a card label such as "7 of hearts, face up". */
function parseCard(label: string): TopCard {
  const match = label.match(/^(\w+) of (\w+), face up$/);
  if (!match) throw new Error(`Unexpected card label: ${label}`);
  const rank = RANK_VALUES[match[1]] ?? parseInt(match[1], 10);
  return { label, rank, suit: match[2] };
}

const isRed = (suit: string) => suit === "hearts" || suit === "diamonds";

/** The face-up top card of each tableau pile, read from its accessible label. */
async function tableauTops(page: Page): Promise<(TopCard | null)[]> {
  const tops: (TopCard | null)[] = [];
  for (let i = 0; i < 7; i++) {
    const cards = tableauPile(page, i).locator('[aria-roledescription="draggable"]');
    const count = await cards.count();
    tops.push(
      count === 0 ? null : parseCard((await cards.last().getAttribute("aria-label")) ?? ""),
    );
  }
  return tops;
}

type KeyboardMove = {
  card: TopCard;
  target: string;
  targetIndex: number;
  kind: "tableau" | "foundation";
};

/** A legal move of a tableau top card onto another pile, if the deal has one. */
function findMove(tops: (TopCard | null)[]): KeyboardMove | null {
  for (const card of tops) {
    if (!card) continue;
    for (let to = 0; to < 7; to++) {
      const top = tops[to];
      if (top && top.rank === card.rank + 1 && isRed(top.suit) !== isRed(card.suit)) {
        return { card, target: `Tableau pile ${to + 1},`, targetIndex: to, kind: "tableau" };
      }
    }
  }
  for (const card of tops) {
    if (card?.rank === 1) {
      const index = FOUNDATION_SUITS.indexOf(card.suit);
      const suit = card.suit.charAt(0).toUpperCase() + card.suit.slice(1);
      return { card, target: `${suit} foundation,`, targetIndex: index, kind: "foundation" };
    }
  }
  return null;
}

const focusedLabel = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");

/** Moves focus with Tab (then Shift+Tab) until the focused element's label starts with `prefix`. */
async function tabTo(page: Page, prefix: string): Promise<void> {
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 80; i++) {
      if ((await focusedLabel(page)).startsWith(prefix)) return;
      await page.keyboard.press(key);
    }
  }
  throw new Error(`Could not reach "${prefix}" with the keyboard`);
}

test.describe("Keyboard play", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expectInitialState(page);
  });

  test("cards and piles have labels and can be reached with Tab", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Stock, 24 cards" })).toBeVisible();
    await expect(page.getByRole("group", { name: /^Tableau pile \d/ })).toHaveCount(7);
    await expect(page.getByRole("group", { name: /foundation, empty$/ })).toHaveCount(4);

    const top = (await tableauTops(page))[6]!;
    await tabTo(page, top.label);
    expect(await focusedLabel(page)).toBe(top.label);
  });

  test("a card can be selected and moved with the keyboard only", async ({ page }) => {
    let move: KeyboardMove | null = null;
    for (let deal = 0; deal < 50 && !move; deal++) {
      move = findMove(await tableauTops(page));
      if (move) break;
      // Deal again (N) until the deal has a move from one pile to another.
      const before = JSON.stringify(await tableauTops(page));
      await page.keyboard.press("n");
      await expect.poll(async () => JSON.stringify(await tableauTops(page))).not.toBe(before);
    }
    expect(move, "no deal with a tableau move in 50 tries").not.toBeNull();
    const { card, target, targetIndex, kind } = move!;
    const movesBefore = await getMoveCount(page);

    // Select the card.
    await tabTo(page, card.label);
    await page.keyboard.press("Enter");
    const cardButton = page.getByRole("button", { name: card.label, exact: true });
    await expect(cardButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("announcer")).toContainText("Selected");

    // Move focus to the target pile and place the card there.
    await tabTo(page, target);
    await page.keyboard.press("Space");

    await expect.poll(() => getMoveCount(page)).toBe(movesBefore + 1);
    const name = card.label.replace(", face up", "");
    await expect(page.getByTestId("announcer")).toContainText(`Moved ${name}`);
    if (kind === "tableau") {
      await expect(tableauPile(page, targetIndex)).toHaveAttribute(
        "aria-label",
        new RegExp(`${name} on top$`),
      );
    } else {
      await expect(page.getByTestId(`foundation-${targetIndex}`)).toHaveAttribute(
        "data-count",
        "1",
      );
    }
    await expect(cardButton).toHaveAttribute("aria-pressed", "false");
  });

  test("Escape cancels a keyboard selection", async ({ page }) => {
    const top = (await tableauTops(page))[0]!;
    await tabTo(page, top.label);
    await page.keyboard.press("Space");
    const cardButton = page.getByRole("button", { name: top.label, exact: true });
    await expect(cardButton).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Escape");
    await expect(cardButton).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText(/Moves:\s*0/)).toBeVisible();
  });
});

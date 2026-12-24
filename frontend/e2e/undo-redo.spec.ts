import { test, expect } from "@playwright/test";
import {
  expectInitialState,
  drawFromStock,
  wasteCard,
  foundationPile,
  tableauPile,
  undoButton,
  redoButton,
  getMoveCount,
  getWasteCount,
  getStockCount,
  getTotalVisibleCards,
  newGame,
} from "./helpers";

test.describe("Undo / Redo", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expectInitialState(page);
  });

  test("undo reverses last move", async ({ page }) => {
    await drawFromStock(page, 1);
    await page.waitForTimeout(200);
    expect(await getMoveCount(page)).toBe(1);

    await undoButton(page).click();
    await page.waitForTimeout(200);

    expect(await getMoveCount(page)).toBe(0);
    expect(await getWasteCount(page)).toBe(0);
  });

  test("undo multiple moves", async ({ page }) => {
    await drawFromStock(page, 3);
    await page.waitForTimeout(200);
    expect(await getMoveCount(page)).toBe(3);

    for (let i = 0; i < 3; i++) {
      await undoButton(page).click();
      await page.waitForTimeout(100);
    }

    expect(await getMoveCount(page)).toBe(0);
    expect(await getWasteCount(page)).toBe(0);
    expect(await getStockCount(page)).toBe(24);
  });

  test("redo redoes undone move", async ({ page }) => {
    await drawFromStock(page, 1);
    await page.waitForTimeout(200);
    expect(await getMoveCount(page)).toBe(1);

    await undoButton(page).click();
    await page.waitForTimeout(200);
    expect(await getMoveCount(page)).toBe(0);

    await redoButton(page).click();
    await page.waitForTimeout(200);
    expect(await getMoveCount(page)).toBe(1);
    expect(await getWasteCount(page)).toBe(1);
  });

  test("undo then new move clears redo stack", async ({ page }) => {
    await drawFromStock(page, 1);
    await page.waitForTimeout(200);

    await undoButton(page).click();
    await page.waitForTimeout(200);
    expect(await getMoveCount(page)).toBe(0);

    await drawFromStock(page, 1);
    await page.waitForTimeout(200);
    expect(await getMoveCount(page)).toBe(1);

    // Redo should no longer work
    const prevMoves = await getMoveCount(page);
    await redoButton(page).click();
    await page.waitForTimeout(200);
    expect(await getMoveCount(page)).toBe(prevMoves);
  });

  test("undo is disabled with empty history", async ({ page }) => {
    await expect(undoButton(page)).toBeDisabled();
    expect(await getMoveCount(page)).toBe(0);
  });

  test("redo with nothing to redo does nothing", async ({ page }) => {
    const totalCards = await getTotalVisibleCards(page);
    await redoButton(page).click();
    await page.waitForTimeout(200);

    expect(await getTotalVisibleCards(page)).toBe(totalCards);
    expect(await getMoveCount(page)).toBe(0);
  });

  test("undo restores flipped cards", async ({ page }) => {
    await drawFromStock(page, 5);
    await page.waitForTimeout(200);

    const faceDownBefore = await page.locator(".card-back").count();

    for (let i = 0; i < 5; i++) {
      await undoButton(page).click();
      await page.waitForTimeout(100);
    }

    const faceDownAfter = await page.locator(".card-back").count();
    expect(faceDownAfter).toBe(faceDownBefore);
  });
});

test.describe("Hints and redo", () => {
  test("a hint doesn't change what redo does", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('[data-testid="stock-pile"]');
    await page.getByPlaceholder("Enter seed…").fill("12345");
    await page.getByRole("button", { name: "Play Seed" }).click();
    const board = () =>
      page
        .locator('[data-testid="tableau-row"], [data-testid="top-row"]')
        .evaluateAll((rows) => rows.map((row) => row.textContent).join("|"));
    const dealt = await board();
    await page.getByRole("button", { name: "Hint" }).click();
    await expect(page.getByText("Hint active")).toBeVisible();
    await redoButton(page).click();
    expect(await board()).toBe(dealt);
    expect(await getMoveCount(page)).toBe(0);
  });

  test("Ctrl+R is left to the browser", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('[data-testid="stock-pile"]');
    const prevented = await page.evaluate(() => {
      const press = (init: KeyboardEventInit) => {
        const e = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
        document.body.dispatchEvent(e);
        return e.defaultPrevented;
      };
      return {
        plain: press({ key: "r" }),
        ctrl: press({ key: "r", ctrlKey: true }),
        cmd: press({ key: "r", metaKey: true }),
      };
    });
    expect(prevented).toEqual({ plain: true, ctrl: false, cmd: false });
  });
});

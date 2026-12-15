import { test, expect } from "@playwright/test";
import {
  expectInitialState,
  drawFromStock,
  getMoveCount,
  getStockCount,
  getWasteCount,
  newGame,
} from "./helpers";

test.describe("Saved game", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expectInitialState(page);
  });

  test("a reload resumes the game in progress", async ({ page }) => {
    const seed = await page.getByRole("button", { name: /Seed:/ }).textContent();
    await drawFromStock(page, 3);
    await expect.poll(() => getMoveCount(page)).toBe(3);

    await page.reload();

    await expect(page.getByRole("button", { name: /Seed:/ })).toHaveText(seed!);
    expect(await getMoveCount(page)).toBe(3);
    expect(await getStockCount(page)).toBe(21);
    expect(await getWasteCount(page)).toBe(3);
  });

  test("leaving a game with moves for a new one counts it as played", async ({ page }) => {
    await drawFromStock(page, 1);
    await newGame(page);

    const stats = await page.evaluate(() => JSON.parse(localStorage.getItem("solitaire-stats")!));
    expect(stats).toMatchObject({ played: 1, won: 0, currentStreak: 0 });
  });
});

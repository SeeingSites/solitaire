import { test, expect } from "@playwright/test";
import {
  expectInitialState,
  getStockCount,
  getWasteCount,
  getFoundationCardCount,
  getTableauCardCount,
  getTotalVisibleCards,
  tableauPile,
  foundationPile,
  wastePile,
  statusText,
} from "./helpers";

test.describe("Game Initialization", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expectInitialState(page);
  });

  test("new game deals 7 tableau piles", async ({ page }) => {
    const tableauContainer = page.getByTestId("tableau-row");
    const pileCount = await tableauContainer.locator("> div").count();
    expect(pileCount).toBe(7);
  });

  test("stock starts with 24 cards", async ({ page }) => {
    expect(await getStockCount(page)).toBe(24);
  });

  test("waste starts empty", async ({ page }) => {
    expect(await getWasteCount(page)).toBe(0);
    await expect(wastePile(page)).toContainText("Waste");
  });

  test("foundations start empty with suit symbols", async ({ page }) => {
    const suitSymbols = ["♥", "♦", "♣", "♠"];
    for (let i = 0; i < 4; i++) {
      await expect(foundationPile(page, i)).toContainText(suitSymbols[i]);
    }
  });

  test("status bar shows initial state", async ({ page }) => {
    await expect(statusText(page)).toContainText("Moves: 0");
    await expect(page.getByTestId("stock-count")).toHaveText("24");
    await expect(page.getByTestId("waste-pile")).toHaveAttribute("data-count", "0");
  });

  test("total visible cards is 52", async ({ page }) => {
    const total = await getTotalVisibleCards(page);
    expect(total).toBe(52);
  });

  test("card faces load from the app itself, with no other host", async ({ page }) => {
    // Refuse every request that leaves the app's own origin, as if offline.
    const origin = new URL(page.url()).origin;
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
    );
    await page.reload();
    await expectInitialState(page);

    const faces = page.getByTestId("tableau-row").getByRole("img");
    await expect(faces).toHaveCount(7);
    for (const face of await faces.all()) {
      const src = await face.evaluate((img: HTMLImageElement) => img.src);
      expect(src.startsWith(`${origin}/cards/`)).toBe(true);
      await expect
        .poll(() => face.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
    }
  });
});

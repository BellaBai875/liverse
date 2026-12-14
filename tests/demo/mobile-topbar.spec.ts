import { test, expect } from "@playwright/test";

test("mobile topbar keeps venue and show entry points separate", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "This regression targets the mobile viewport.");
  await page.goto("./seats");
  const venue = page.getByRole("button", { name: "选择场馆" });
  const show = page.getByRole("button", { name: "选择场次" });
  await expect(venue).toBeVisible();
  await expect(show).toBeVisible();

  const [venueBox, showBox] = await Promise.all([venue.boundingBox(), show.boundingBox()]);
  expect(venueBox).not.toBeNull();
  expect(showBox).not.toBeNull();
  expect(venueBox!.x + venueBox!.width).toBeLessThanOrEqual(showBox!.x);
  expect(venueBox!.y).toBe(showBox!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  const [venueText, showText] = await Promise.all([
    venue.locator("strong").boundingBox(),
    show.locator("strong").boundingBox(),
  ]);
  expect(venueText).not.toBeNull();
  expect(showText).not.toBeNull();
  expect(venueText!.x + venueText!.width).toBeLessThanOrEqual(showText!.x);

  await page.setViewportSize({ width: 320, height: 800 });
  const [narrowVenueBox, narrowShowBox] = await Promise.all([venue.boundingBox(), show.boundingBox()]);
  expect(narrowVenueBox).not.toBeNull();
  expect(narrowShowBox).not.toBeNull();
  expect(narrowVenueBox!.x + narrowVenueBox!.width).toBeLessThanOrEqual(narrowShowBox!.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

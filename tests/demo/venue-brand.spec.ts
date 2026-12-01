import { test, expect } from "@playwright/test";
import sharp from "sharp";

test("3D renders the approved brand palette and original logo on desktop and mobile", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./seats");
  await page.getByRole("button", { name: "3D 视图", exact: true }).click();
  const canvas = page.locator(".venue-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  await expect(canvas).toHaveAttribute("data-brand-screen", "ready");
  await expect(canvas).toHaveAttribute("data-seat-count", "1208");
  await expect(page.getByLabel("3D座席颜色图例")).toContainText("首层坐席二层坐席当前选择");
  await expect(page.locator(".model-layers button.active")).toHaveCSS("background-color", "rgb(255, 80, 24)");

  const screenshot = await canvas.screenshot();
  const { data, info } = await sharp(screenshot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // Check real WebGL pixels, independently of CSS and the scene's diagnostic attributes.
  // Sample away from the rounded corner, whose clipped pixels include the parent border at high DPR.
  const backgroundIndex = (10 * info.width + Math.floor(info.width / 2)) * info.channels;
  const background = [...data.subarray(backgroundIndex, backgroundIndex + 3)];
  expect(background).toEqual([20, 22, 25]);
  let orange = 0, light = 0, graphite = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 115 && r > g * 1.65 && g > b * 1.35) orange++;
    if (r > 165 && g > 165 && b > 165 && Math.max(r, g, b) - Math.min(r, g, b) < 35) light++;
    if (r >= 30 && r < 110 && g >= 30 && g < 110 && b >= 30 && b < 120 && Math.max(r, g, b) - Math.min(r, g, b) < 30) graphite++;
  }
  const pixels = info.width * info.height;
  expect(orange / pixels).toBeGreaterThan(0.001);
  expect(light / pixels).toBeGreaterThan(0.001);
  expect(graphite / pixels).toBeGreaterThan(0.01);
  await page.locator(".mode-3d").screenshot({ path: `output/verification/shanghai-brand-3d-${testInfo.project.name}.png` });
  for (const [label, count] of [["仅看 1F", "800"], ["仅看 2F", "408"], ["全馆", "1208"]]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(canvas).toHaveAttribute("data-visible-seat-count", count);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("a failed brand image still leaves the 3D model and floor controls usable", async ({ page }) => {
  await page.route("**/assets/liverse-logo-reference-*.png", route => route.abort());
  await page.goto("./seats");
  await page.getByRole("button", { name: "3D 视图", exact: true }).click();
  const canvas = page.locator(".venue-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  await expect(canvas).toHaveAttribute("data-brand-screen", "fallback");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "仅看 2F", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-visible-seat-count", "408");
  await page.getByRole("button", { name: "回到 2D 座位图", exact: true }).click();
  await expect(page.locator(".seat")).toHaveCount(800);
});

import { test, expect } from "@playwright/test";


test("practice header and segmented progress remain interactive and accessible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/*.woff2", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 350));
    await route.continue();
  });
  await page.goto("/vocabulary/practice?level=N5");
  const back = page.getByRole("link", { name: "返回单词花园" });
  await expect(back).toBeVisible();
  const progress = page.getByRole("progressbar", { name: "抽背进度" });
  await expect(progress).toHaveAttribute("aria-valuenow", "1");
  await page.getByRole("button", { name: "下一个" }).click();
  await expect(progress).toHaveAttribute("aria-valuenow", "2");
  const ripple = page.locator("canvas.ripple-canvas");
  await expect(ripple).toHaveCount(1, { timeout: 5000 });
  await page.evaluate(() => {
    (window as Window & { rippleCanvas?: HTMLCanvasElement }).rippleCanvas =
      document.querySelector<HTMLCanvasElement>("canvas.ripple-canvas") ?? undefined;
  });
  await expect(ripple).toHaveCount(0, { timeout: 5000 });
  await page.getByRole("button", { name: "下一个" }).click();
  await expect(progress).toHaveAttribute("aria-valuenow", "3");
  await expect(ripple).toHaveCount(1, { timeout: 5000 });
  expect(await page.evaluate(() => (window as Window & { rippleCanvas?: HTMLCanvasElement }).rippleCanvas
    === document.querySelector("canvas.ripple-canvas"))).toBe(true);
  const restart = page.getByRole("link", { name: "重抽本轮" });
  expect(await restart.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(back).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

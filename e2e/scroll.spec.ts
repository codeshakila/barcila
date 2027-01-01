import { expect, test } from "@playwright/test";

test("wheel and section links scroll smoothly, with reduced-motion support", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const scrollY = () => page.evaluate(() => window.scrollY);
  await page.evaluate(() => {
    document.documentElement.dataset.intermediateScroll = "false";
    window.addEventListener("scroll", () => {
      if (window.scrollY > 0 && window.scrollY < 500)
        document.documentElement.dataset.intermediateScroll = "true";
    });
  });

  await page.mouse.move(100, 400);
  await page.mouse.wheel(0, 500);
  await expect.poll(scrollY).toBe(500);
  await expect(page.locator("html")).toHaveAttribute(
    "data-intermediate-scroll",
    "true",
  );

  await page.getByRole("link", { name: "Back to top" }).click();
  await expect(page).toHaveURL(/#top$/);
  await expect.poll(scrollY).toBe(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  expect(
    await page.evaluate(() => {
      const event = new WheelEvent("wheel", {
        deltaY: 100,
        bubbles: true,
        cancelable: true,
      });
      return document.body.dispatchEvent(event);
    }),
  ).toBe(true);
});

test("wheel scroll stays inside the mobile navigation drawer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 390 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer).toBeVisible();
  await page.mouse.move(180, 220);
  await page.mouse.wheel(0, 180);
  await expect
    .poll(() => drawer.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  await page.mouse.wheel(0, 1000);
  await expect
    .poll(() =>
      drawer.evaluate(
        (element) =>
          element.scrollHeight - element.clientHeight - element.scrollTop,
      ),
    )
    .toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

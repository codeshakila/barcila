import { test, expect } from "@playwright/test";

test("the homepage reports one catalog error and restores all shelves on retry", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const fetchRequest = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = new URL(
        input instanceof Request ? input.url : input,
        location.href,
      );
      if (
        url.pathname === "/api/v1/products" &&
        !document.documentElement?.hasAttribute("data-catalog-restored")
      ) {
        return Promise.resolve(new Response(null, { status: 503 }));
      }
      return fetchRequest(input, init);
    };
  });
  await page.goto("/");
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toHaveCount(1);
  await expect(alert).toContainText("Couldn’t load the product catalog.");
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-catalog-restored", "");
  });
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(alert).toHaveCount(0);
  for (const name of ["New arrivals", "Shop the look", "Best sellers"]) {
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
});

test("responsive campaign and navigation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator("h1")).toBeVisible();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
  }
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("New In").click();
  await expect(page.locator(".mega")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button("New In")).toBeFocused();
  await button("Next campaign").click();
  await expect(page.locator("h1")).toHaveText("Modern Forms");
  await button("Discover collection").click();
  await expect(page.locator("h1")).toHaveText("Men");
  await page.keyboard.press("Escape");
  await page.goto("/");
  await page.setViewportSize({ width: 375, height: 812 });
  await button("Menu").click();
  await page.getByRole("dialog").getByText("Women", { exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Women");
  await button("Search").click();
  await page.getByRole("searchbox").fill("leather");
  await expect(
    page.getByRole("dialog").getByText("Bow Ballet Flats", { exact: false }),
  ).toBeVisible();
  await button("Close").click();
  await button("Subscribe").click();
  await expect(page.locator("#newsletter").getByRole("status")).toContainText(
    "valid email",
  );
  await page.getByLabel("Email address").fill("preview@example.com");
  await button("Subscribe").click();
  await expect(page.locator("#newsletter").getByRole("status")).toContainText(
    "Demo signup complete",
  );
  expect(errors).toEqual([]);
});

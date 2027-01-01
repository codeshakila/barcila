import { expect, test } from "@playwright/test";

const dress = "/products/column-maxi-dress?color=Ivory";
const scarf = "/products/silk-neckerchief";

test("saving a favorite in a second tab preserves the bag and updates both tabs", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await Promise.all([page.goto(dress), other.goto(dress)]);
  const add = page.getByRole("button", { name: "Add to bag", exact: true });
  const favorite = other.getByRole("button", {
    name: "Save Column Maxi Dress",
    exact: true,
  });
  await expect(favorite).toBeVisible();
  await page.getByRole("button", { name: "XS", exact: true }).click();
  await add.click();
  const bag = page.getByRole("dialog", { name: "Shopping bag" });
  await expect(bag).toContainText("Ivory · XS");
  await bag.getByRole("button", { name: "Close", exact: true }).click();
  await favorite.click();
  await expect(
    page.getByRole("button", {
      name: "Remove from wishlist Column Maxi Dress",
      exact: true,
    }),
  ).toBeVisible();
  await other
    .getByRole("button", { name: "Shopping bag", exact: true })
    .click();
  await expect(
    other.getByRole("dialog", { name: "Shopping bag" }),
  ).toContainText("Ivory · XS");
  await page.goto("/bag");
  await page.reload();
  await expect(page.locator(".bagline")).toContainText("Ivory · XS");
  await other.goto("/wishlist");
  await expect(other.locator(".card")).toContainText("Column Maxi Dress");
});

test("concurrent adds use the latest quantity and survive reload", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  const tabs = [page, other];
  await Promise.all(tabs.map((tab) => tab.goto(scarf)));
  const buttons = tabs.map((tab) =>
    tab.getByRole("button", { name: "Add to bag", exact: true }),
  );
  await Promise.all(buttons.map((button) => expect(button).toBeEnabled()));
  await Promise.all(buttons.map((button) => button.click()));
  for (const tab of tabs) {
    await expect(
      tab
        .getByRole("dialog", { name: "Shopping bag" })
        .locator(".bagline .quantity"),
    ).toContainText("2");
    await tab.goto("/bag");
    await expect(tab.locator(".bagline .quantity")).toContainText("2");
  }
});

test("a tab that cannot read storage cannot overwrite an existing bag", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await Promise.all([page.goto(scarf), other.goto(dress)]);
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await expect(page.locator(".bagline")).toContainText("Silk Neckerchief");
  await other.evaluate(() => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === "barcila-guest-v1")
        throw new DOMException("Storage unavailable", "SecurityError");
      return original.call(this, key);
    };
  });
  await other
    .getByRole("button", { name: "Save Column Maxi Dress", exact: true })
    .click();
  await expect(
    other.getByRole("button", {
      name: "Remove from wishlist Column Maxi Dress",
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/bag");
  await expect(page.locator(".bagline")).toContainText("Silk Neckerchief");
  await page.goto("/wishlist");
  await expect(page.locator(".card")).toHaveCount(0);
});

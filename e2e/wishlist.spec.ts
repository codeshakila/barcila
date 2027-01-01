import { expect, test } from "@playwright/test";

const dress = "/products/column-maxi-dress";
const id = "column-maxi-dress";
const storageKey = "barcila-guest-v1";

test("wishlist preserves the saved color and price on links and when moving to the bag", async ({
  page,
}) => {
  await page.goto(dress);
  await page.getByRole("button", { name: "Ivory", exact: true }).click();
  await page
    .getByRole("button", { name: "Save Column Maxi Dress", exact: true })
    .click();
  await page.getByRole("button", { name: "Wishlist", exact: true }).click();
  await page.reload();
  const card = page.locator(".card");
  await expect(card).toContainText("$198");
  await expect(card).not.toContainText("$158.40");
  await expect(card.getByRole("img")).toHaveAccessibleName(
    "Ivory Column Maxi Dress",
  );
  await card.getByRole("link").click();
  await expect(page).toHaveURL(/color=Ivory/);
  await expect(
    page.getByRole("heading", { name: "Color · Ivory" }),
  ).toBeVisible();
  await page.goBack();

  await card
    .getByRole("button", { name: "Quick view Column Maxi Dress" })
    .click();
  const quick = page.getByRole("dialog", { name: "Column Maxi Dress" });
  await expect(
    quick.getByRole("heading", { name: "Color · Ivory" }),
  ).toBeVisible();
  await expect(quick).toContainText("$198");
  await quick.getByRole("button", { name: "XS", exact: true }).click();
  await quick.getByRole("button", { name: "Move to bag" }).click();
  const bag = page.getByRole("dialog", { name: "Shopping bag" });
  await expect(bag.locator(".bagline")).toContainText("Ivory · XS · $198");
  await bag.getByRole("button", { name: "Move to wishlist" }).click();
  await expect(page.locator(".card")).toContainText("Ivory");
  await page.reload();
  await expect(page.locator(".card")).toContainText("$198");
});

test("legacy favorites keep their default and can be updated without duplicates", async ({
  page,
  context,
}) => {
  await page.goto("/wishlist");
  await page.evaluate(
    ({ storageKey, id }) => {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ state: { saved: [id] }, version: 0 }),
      );
    },
    { storageKey, id },
  );
  await page.reload();
  await expect(page.locator(".card")).toContainText("$158.40");
  const other = await context.newPage();
  await other.goto(dress + "?color=Ivory");
  await other
    .getByRole("button", { name: "Save Column Maxi Dress", exact: true })
    .click();
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card")).toContainText("Ivory");
  await expect(page.locator(".card")).not.toContainText("$158.40");
  await page
    .getByRole("button", { name: "Remove from wishlist Column Maxi Dress" })
    .click();
  await expect(page.getByText("Your wishlist is empty.")).toBeVisible();
  await expect(
    other.getByRole("button", { name: "Save Column Maxi Dress", exact: true }),
  ).toBeVisible();
});

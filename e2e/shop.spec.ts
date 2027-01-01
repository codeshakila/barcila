import { test, expect } from "@playwright/test";
test("mobile purchase, persistence, discount and payment retry", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/shop");
  await btn("Filters +").click();
  await page.getByLabel("category").selectOption("Dresses");
  await btn("Apply filters").click();
  await expect(page).toHaveURL(/category=Dresses/);
  await page.getByLabel("Sort").selectOption("low");
  await expect(page).toHaveURL(/category=Dresses&sort=low/);
  await expect(page.locator(".card a").first()).toContainText("Tie Wrap Dress");
  await page
    .locator(".card a")
    .filter({ hasText: "Column Maxi Dress" })
    .click();
  await btn("Save Column Maxi Dress").click();
  await btn("Ivory").click();
  await btn("M").click();
  await btn("Add to bag").click();
  await page.getByRole("dialog").getByLabel("Increase quantity").click();
  await page.reload();
  await btn("Shopping bag").click();
  await expect(page.getByRole("dialog")).toContainText("$396");
  await page.getByLabel("Coupon").fill("bad");
  await btn("Apply").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("Coupon").fill("AUTUMN10");
  await btn("Apply").click();
  await expect(page.getByRole("dialog")).toContainText("$356.40");
  await page.getByText("Checkout", { exact: true }).click();
  const main = page.getByRole("main");
  await main.getByLabel("Full name").fill("Demo Guest");
  await main.getByLabel("Email").fill("test@example.com");
  await btn("Continue").click();
  for (const [field, value] of Object.entries({
    street: "123 Main St",
    city: "Boston",
    state: "MA",
    ZIP: "02110",
  }))
    await main.getByLabel(field).fill(value);
  await btn("Continue").click();
  await main.getByLabel("Payment method").selectOption("Demo declined");
  await btn("Continue").click();
  await btn("Place order").click();
  await expect(page.getByRole("alert")).toContainText("Payment declined");
  await btn("Back").click();
  await main.getByLabel("Payment method").selectOption("Demo card");
  await btn("Continue").click();
  await btn("Place order").click();
  await expect(main).toContainText("confirmed");
  await btn("Wishlist").click();
  await btn("Remove from wishlist Column Maxi Dress").click();
  await expect(main).toContainText("empty");
});
test("password visibility resets when switching forms or navigating back", async ({
  page,
}) => {
  await page.goto("/account");
  const main = page.getByRole("main");
  const password = main.getByLabel("Password · 8 characters minimum");
  const button = (name: string) =>
    main.getByRole("button", { name, exact: true });

  await main.getByLabel("Email").fill("demo@example.com");
  await password.fill("DemoPassword");
  await button("Show password").press("Enter");
  await expect(password).toHaveAttribute("type", "text");
  await button("Hide password").press("Enter");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveValue("DemoPassword");
  await button("Show password").click();

  await button("Create account").click();
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toBeEmpty();
  await button("Show password").click();
  await page.goBack();
  await expect(main.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toBeEmpty();
  await button("Show password").click();

  await button("Forgot password").click();
  await expect(password).toHaveCount(0);
  await expect(main.getByLabel("Email")).toHaveValue("demo@example.com");
  await button("Open demo reset link").click();
  await expect(
    main.getByRole("heading", { name: "Reset password" }),
  ).toBeVisible();
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toBeEmpty();
  await expect(button("Show password")).toBeVisible();
});

test("register, verify, logout and return", async ({ page }) => {
  await page.goto("/account");
  const main = page.getByRole("main");
  await main.getByText("Create account").click();
  await main.getByLabel("Full name").fill("Demo Person");
  await main.getByLabel("Email").fill("person@example.com");
  await main.getByLabel("Password", { exact: false }).fill("Demo12345");
  await main.getByRole("button", { name: "Show password" }).click();
  await main.getByRole("button", { name: "Create account" }).click();
  await main.getByText("Verify email with demo link").click();
  await expect(main).toContainText("Verified");
  await main.getByText("Sign out").click();
  const password = main.getByLabel("Password · 8 characters minimum");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toBeEmpty();
  await main.getByLabel("Email").fill("person@example.com");
  await main.getByLabel("Password", { exact: false }).fill("Demo12345");
  await main.getByRole("button", { name: "Sign in" }).click();
  await expect(main).toContainText("My account");
  await page.reload();
  await expect(main).toContainText("My account");
});

test("recover from service failure and browse using the keyboard", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => sessionStorage.setItem("bc-fail-search", "yes"));
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const input = page.getByRole("searchbox");
  await input.fill("silk");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.evaluate(() => sessionStorage.removeItem("bc-fail-search"));
  await page.getByText("Try again").click();
  await expect(page.locator("dialog a.entry").first()).toBeVisible();
  await input.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("h1")).toHaveText("Silk Neckerchief");
  await page.getByText("Add to bag", { exact: true }).press("Enter");
  await page.getByRole("dialog").getByText("Remove", { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("empty");
});
test("signed-in checkout reuses a saved address and updates order history", async ({
  page,
}) => {
  await page.goto("/account");
  const main = page.getByRole("main");
  const click = (text: string) => main.getByText(text, { exact: true }).click();
  await main.getByLabel("Email").fill("demo@example.com");
  await main.getByLabel("Password", { exact: false }).fill("Barcila26");
  await main.getByRole("button", { name: "Sign in" }).click();
  for (const [field, value] of Object.entries({
    street: "10 Test Road",
    city: "Boston",
    state: "MA",
    ZIP: "02110",
  }))
    await main.getByLabel(field).fill(value);
  await click("Add address");
  await expect(main).toContainText("10 Test Road");
  await page.goto("/products/silk-neckerchief");
  await click("Add to bag");
  await page.getByRole("dialog").getByText("Checkout").click();
  await click("Use my account details");
  await click("Continue");
  await click("Use 10 Test Road");
  await click("Continue");
  await click("Continue");
  await click("Place order");
  await expect(main).toContainText("confirmed");
  await page.goto("/account");
  await expect(main.locator("summary")).toContainText("BC");
  await main.locator("summary").click();
  await expect(main).toContainText("Silk Neckerchief");
  await page.goto("/bag");
  await expect(main).toContainText("empty");
});

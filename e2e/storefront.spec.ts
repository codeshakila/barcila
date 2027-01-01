import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test("search suggestions, results and product links agree on a color and department", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "Search").click();
  const search = page.getByRole("searchbox");
  await search.fill("Women");
  await expect(page.getByRole("dialog")).toContainText("View all (20)");
  await search.press("Enter");
  await expect(page.locator(".toolbar")).toContainText("20 pieces");
  await button(page, "Search").click();
  await search.fill("black blazer");
  const suggestion = page.locator("dialog a.entry");
  await expect(suggestion).toHaveText(/Classic Suit Jacket.*Black.*268/);
  await search.press("Enter");
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card a")).toHaveAttribute(
    "href",
    /classic-suit-jacket\?color=Black/,
  );
  await page.locator(".card a").click();
  await expect(page.locator(".purchase")).toContainText("Color · Black");
  await button(page, "Search").click();
  await search.fill("camel blazer");
  await page
    .getByRole("dialog")
    .getByText("Classic Suit Jacket", { exact: false })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".purchase")).toContainText("Color · Camel");
});

test("Quick view keeps catalog size order for filtered clothing and shoes", async ({
  page,
}) => {
  const main = page.getByRole("main");
  const dialog = page.getByRole("dialog");
  for (const [category, product, color, size, sizes] of [
    ["Dresses", "Column Maxi Dress", "Ivory", "M", ["XS", "S", "M", "L", "XL"]],
    [
      "Shoes",
      "Bow Ballet Flats",
      "Camel",
      "41",
      ["38", "39", "40", "41", "42"],
    ],
  ] as const) {
    await page.goto("/shop?category=" + category);
    await button(page, "Filters +").click();
    await dialog.locator('select[name="color"]').selectOption(color);
    await dialog.locator('select[name="size"]').selectOption(size);
    await dialog.getByRole("button", { name: "Apply filters" }).click();
    const card = main.locator(".card").filter({ hasText: product });
    await expect(card.getByRole("link")).toHaveAttribute(
      "href",
      new RegExp("color=" + color + "$"),
    );
    await button(page, "Quick view " + product).click();
    await expect(
      dialog.getByRole("heading", { name: "Color · " + color }),
    ).toBeVisible();
    const sizeButtons = dialog
      .locator(".purchase .choices")
      .filter({
        has: button(page, size),
      })
      .getByRole("button");
    await expect(sizeButtons).toHaveText([...sizes]);
    await expect(
      dialog.getByRole("button", { name: sizes.at(-1), exact: true }),
    ).toBeDisabled();
    await expect(
      dialog.getByRole("button", { name: "Add to bag", exact: true }),
    ).toBeDisabled();
    await dialog.getByRole("button", { name: size, exact: true }).click();
    await dialog
      .getByRole("button", { name: "Add to bag", exact: true })
      .click();
    await expect(dialog).toContainText(color + " · " + size + " · $");
  }
});

test("opening a different color from search resets size and quantity", async ({
  page,
}) => {
  await page.goto("/products/column-maxi-dress?color=Espresso");
  const purchase = page.locator(".purchase");
  const xl = button(page, "XL");
  const add = button(page, "Add to bag");
  const quantity = purchase.locator(".quantity");
  const increase = button(page, "Increase quantity");
  await xl.click();
  await increase.click();
  await expect(xl).toHaveAttribute("aria-pressed", "true");
  await expect(quantity).toContainText("2");

  await button(page, "Search").click();
  await page.getByRole("searchbox").fill("ivory dress");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Column Maxi Dress/ })
    .click();
  await expect(purchase).toContainText("Color · Ivory");
  await expect(xl).toBeDisabled();
  await expect(xl).toHaveAttribute("aria-pressed", "false");
  await expect(quantity).toContainText("1");
  await expect(increase).toBeDisabled();
  await expect(add).toBeDisabled();
  await expect(purchase).toContainText("Choose a size");

  await page.goBack();
  await expect(purchase).toContainText("Color · Espresso");
  await expect(xl).toHaveAttribute("aria-pressed", "false");
  await expect(add).toBeDisabled();

  await button(page, "M").click();
  await increase.click();
  const ivory = button(page, "Ivory");
  await ivory.press("Enter");
  await expect(purchase).toContainText("Color · Ivory");
  await expect(ivory).toBeFocused();
  await expect(button(page, "M")).toHaveAttribute("aria-pressed", "false");
  await expect(add).toBeDisabled();
  await button(page, "M").click();
  await add.click();
  const bag = page.getByRole("dialog");
  await expect(bag).toContainText("Ivory · M · $198");
  await expect(bag.locator(".quantity")).toContainText("1");
});

test("product details and Quick View limit additional quantities to the stock left for the SKU", async ({
  page,
}) => {
  const purchase = page.locator(".purchase");
  const bag = page.getByRole("dialog", { name: "Shopping bag" });
  const add = () =>
    purchase.getByRole("button", { name: "Add to bag", exact: true });
  const increase = () =>
    purchase.getByRole("button", { name: "Increase quantity" });
  const available = purchase.getByRole("status");
  const choose = (name: string) =>
    purchase.getByRole("button", { name, exact: true }).click();
  const closeBag = () =>
    bag.getByRole("button", { name: "Close", exact: true }).click();

  await page.goto("/products/column-maxi-dress?color=Espresso");
  await choose("XS");
  await expect(available).toHaveText("3 available to add");
  await increase().click();
  await add().click();
  await closeBag();
  await expect(available).toHaveText("1 available to add");
  await expect(increase()).toBeDisabled();
  await add().click();
  await closeBag();
  await expect(available).toHaveText(
    "All available units are already in your bag.",
  );
  await expect(add()).toBeDisabled();
  await expect(increase()).toBeDisabled();
  await expect(
    purchase.getByRole("button", { name: "Decrease quantity" }),
  ).toBeDisabled();

  await choose("S");
  await expect(available).toHaveText("4 available to add");
  await choose("Ivory");
  await choose("XS");
  await expect(available).toHaveText("4 available to add");
  await choose("Espresso");
  await choose("XS");
  await expect(add()).toBeDisabled();

  await button(page, "Shopping bag").click();
  await bag.getByRole("button", { name: "Decrease quantity" }).click();
  await closeBag();
  await expect(available).toHaveText("1 available to add");
  await expect(add()).toBeEnabled();

  await page.goto("/shop?category=Dresses");
  const quick = () => button(page, "Quick view Column Maxi Dress").click();
  await quick();
  await choose("XS");
  await expect(available).toHaveText("1 available to add");
  await expect(increase()).toBeDisabled();
  await add().click();
  await expect(bag.locator(".quantity")).toContainText("3");
  await closeBag();
  await quick();
  await choose("XS");
  await expect(available).toHaveText(
    "All available units are already in your bag.",
  );
  await expect(add()).toBeDisabled();
});

test("a full local store does not interrupt product details or adding to the bag", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage)
        throw new DOMException("Full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await page.goto("/products/silk-neckerchief");
  await button(page, "Add to bag").click();
  await expect(page.getByRole("dialog")).toContainText("Silk Neckerchief");
});

test("applying a price while the catalog loads keeps the filters from the URL", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = async (url, options) => {
      const response = await original(url, options);
      if (String(url).endsWith("/products"))
        await new Promise<void>((resolve) => {
          window.addEventListener("release-products", () => resolve(), {
            once: true,
          });
          document.body.dataset.catalogHeld = "yes";
        });
      return response;
    };
  });
  await page.goto("/shop?category=Dresses&color=Ivory&size=M");
  await button(page, "Filters +").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-catalog-held",
    "yes",
  );
  await page.evaluate(() =>
    window.dispatchEvent(new Event("release-products")),
  );
  const drawer = page.getByRole("dialog");
  await drawer.locator("input[name=max]").fill("198.00");
  await button(page, "Apply filters").click();
  await expect(page).toHaveURL(
    /category=Dresses&color=Ivory&size=M&max=198.00/,
  );
  await expect(page.locator(".card")).toHaveCount(1);
});

test("price filters accept cents, include the exact price and validate the range", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/search?q=espresso%20dress");
  const filters = page.getByRole("dialog", { name: "Filters" });
  const open = () => button(page, "Filters +").click();
  const min = filters.getByLabel("min price ($)");
  const max = filters.getByLabel("max price ($)");
  const apply = filters.getByRole("button", { name: "Apply filters" });
  const card = page.locator(".card").filter({ hasText: "Column Maxi Dress" });

  await open();
  await max.fill("158.40");
  await apply.click();
  await expect(filters).toHaveCount(0);
  await expect(page).toHaveURL(/[?&]max=158\.40(?:&|$)/);
  await expect(card).toContainText("$158.40");

  await open();
  await expect(max).toHaveValue("158.40");
  await min.fill("158.41");
  await apply.click();
  await expect(filters.getByRole("alert")).toHaveText(
    "Maximum price must be at least the minimum price.",
  );
  await expect(page).not.toHaveURL(/[?&]min=/);

  await min.clear();
  await max.fill("158.401");
  expect(
    await max.evaluate(
      (input: HTMLInputElement) => input.validity.stepMismatch,
    ),
  ).toBe(true);
  await apply.click();
  await expect(filters).toBeVisible();
  await expect(page).toHaveURL(/[?&]max=158\.40(?:&|$)/);

  await max.fill("158.39");
  await apply.click();
  await expect(filters).toHaveCount(0);
  await expect(
    page.getByText("No matching products.", { exact: false }),
  ).toBeVisible();
  await open();
  await max.clear();
  await apply.click();
  await expect(card).toContainText("$158.40");
});

test("a new search restores the matching color after choosing another color in previous results", async ({
  page,
}) => {
  const search = async (term: string) => {
    await button(page, "Search").click();
    const input = page.getByRole("searchbox");
    await input.fill(term);
    await input.press("Enter");
  };
  const card = page.locator(".card").filter({ hasText: "Column Maxi Dress" });
  const link = card.getByRole("link");
  const ivory = button(page, "Column Maxi Dress in Ivory");
  const espresso = button(page, "Column Maxi Dress in Espresso");
  const expectEspresso = async () => {
    await expect(page.locator(".toolbar")).toContainText("1 piece");
    await expect(link).toHaveAttribute("href", /color=Espresso$/);
    await expect(link).toContainText("$158.40");
    await expect(link.locator("small")).toHaveText("Espresso");
    await expect(link.getByRole("img")).toHaveAttribute(
      "src",
      "/images/p0.webp",
    );
    await expect(espresso).toHaveAttribute("aria-pressed", "true");
  };

  await page.goto("/");
  await search("espresso dress");
  await expectEspresso();
  await search("Women");
  await expect(page.locator(".toolbar")).toContainText("20 pieces");
  await ivory.click();
  await button(page, "Grid").click();
  await expect(button(page, "Grid")).toHaveAttribute("aria-pressed", "true");
  await expect(ivory).toHaveAttribute("aria-pressed", "true");
  await expect(link).toHaveAttribute("href", /color=Ivory$/);
  await expect(link).toContainText("$198");

  await search("espresso dress");
  await expectEspresso();
  await page.goBack();
  await expect(page.locator(".toolbar")).toContainText("20 pieces");
  await ivory.click();
  await page.goForward();
  await expectEspresso();

  await page.mouse.move(0, 0);
  await button(page, "Quick view Column Maxi Dress").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Color · Espresso");
  await expect(dialog).toContainText("$158.40");
});

test("resubmitting the same query resets swatches while a grid toggle preserves them", async ({
  page,
}) => {
  const search = async (via: "enter" | "view all") => {
    await button(page, "Search").click();
    const input = page.getByRole("searchbox");
    await input.fill("espresso dress");
    if (via === "enter") await input.press("Enter");
    else await button(page, "View all (1)").click();
  };
  await page.goto("/");
  await search("enter");
  await expect(page).toHaveURL(/\/search\?q=espresso%20dress$/);
  const url = page.url();
  const card = page.locator(".card").filter({ hasText: "Column Maxi Dress" });
  const link = card.getByRole("link");
  const ivory = button(page, "Column Maxi Dress in Ivory");
  const dialog = page.getByRole("dialog");

  for (const via of ["enter", "view all"] as const) {
    await ivory.click();
    await expect(link).toHaveAttribute("href", /color=Ivory$/);
    await expect(link).toContainText("$198");
    await search(via);
    await expect(page).toHaveURL(url);
    await expect(link.locator("small")).toHaveText("Espresso");
    await expect(link).toHaveAttribute("href", /color=Espresso$/);
    await expect(link).toContainText("$158.40");
    await expect(link.getByRole("img")).toHaveAttribute(
      "src",
      "/images/p0.webp",
    );

    await button(page, "Quick view Column Maxi Dress").click();
    await expect(dialog).toContainText("Color · Espresso");
    await expect(dialog).toContainText("$158.40");
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  }

  await ivory.click();
  await button(page, "Grid").click();
  await expect(page).toHaveURL(/dense=1/);
  await expect(ivory).toHaveAttribute("aria-pressed", "true");
  await expect(link).toHaveAttribute("href", /color=Ivory$/);
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(ivory).toHaveAttribute("aria-pressed", "true");
});

test("repeating a category suggestion resets the matching dress and Quick View", async ({
  page,
}) => {
  await page.goto("/");
  const search = async () => {
    await button(page, "Search").click();
    await page.getByRole("searchbox").fill("espresso dress");
    const drawer = page.getByRole("dialog");
    await expect(drawer.locator(".entry")).toHaveCount(1);
    await drawer.getByRole("link", { name: "Dresses", exact: true }).click();
  };
  await search();
  await button(page, "Column Maxi Dress in Ivory").click();
  await expect(page.locator(".card")).toContainText("$198");
  await search();
  await expect(page.locator(".card small")).toHaveText("Espresso");
  await expect(page.locator(".card")).toContainText("$158.40");
  await button(page, "Quick view Column Maxi Dress").click();
  await expect(page.getByRole("dialog")).toContainText("Color · Espresso");
  await expect(page.getByRole("dialog")).toContainText("$158.40");
});

test("a late sign-in response leaves the active collection URL intact", async ({
  page,
}) => {
  await page.goto("/account");
  const main = page.getByRole("main");
  await main.getByLabel("Email").fill("demo@example.com");
  await main.getByLabel("Password").fill("Barcila26");
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = async (url, options) => {
      const response = await original(url, options);
      if (String(url).endsWith("/auth/login"))
        await new Promise<void>((resolve) => {
          window.addEventListener("release-login", () => resolve(), {
            once: true,
          });
          document.body.dataset.loginHeld = "yes";
        });
      return response;
    };
  });
  await button(page, "Sign in").click();
  await expect(page.locator("body")).toHaveAttribute("data-login-held", "yes");
  await page.getByRole("link", { name: "BARCILA", exact: true }).click();
  await button(page, "Discover collection").click();
  await expect(page).toHaveURL("/shop?collection=autumn");
  const refreshed = page.waitForResponse(/\/users\/me$/);
  await page.evaluate(() => window.dispatchEvent(new Event("release-login")));
  await refreshed;
  await expect(main.locator(".card").first()).toBeVisible();
  await expect(page).toHaveURL("/shop?collection=autumn");
});

test("each hero leads to a curated in-stock selection, also after sorting", async ({
  page,
}) => {
  for (const [slide, collection, featured, newest, count] of [
    [0, "autumn", "Single Button Blazer", "Slim Buckle Belt", 8],
    [1, "modern-forms", "Zip Bomber Jacket", "Long Wool Overcoat", 8],
    [2, "in-oxblood", "Crescent Shoulder Bag", "Slim Buckle Belt", 4],
  ] as const) {
    await page.goto("/");
    for (let i = 0; i < slide; i++) await button(page, "Next campaign").click();
    await button(page, "Discover collection").click();
    await expect(page).toHaveURL(new RegExp("collection=" + collection));
    const cards = page.locator(".card");
    await expect(cards).toHaveCount(count);
    await expect(cards.first()).toContainText(featured);
    await expect(page.locator("main")).not.toContainText("Sold out");
    await page.getByLabel("Sort").selectOption("new");
    await expect(page).toHaveURL(/sort=new/);
    await expect(cards).toHaveCount(count);
    await expect(cards.first()).toContainText(newest);
    await expect(page.locator("main")).not.toContainText("Sold out");
    await page.getByLabel("Sort").selectOption("");
    await expect(cards.first()).toContainText(featured);
  }
});

test("hover, keyboard selection, quick view and refresh show the same price and image", async ({
  page,
}) => {
  await page.goto("/shop?category=Dresses");
  const card = page.locator(".card").filter({ hasText: "Column Maxi Dress" });
  const link = card.getByRole("link");
  const ivory = button(page, "Column Maxi Dress in Ivory");
  await link.hover();
  await expect(link.getByRole("img")).toHaveAttribute("src", "/images/p0.webp");
  await expect(link).toContainText("$158.40");
  await ivory.hover();
  await expect(link.getByRole("img")).toHaveAttribute("src", "/images/p1.webp");
  await expect(link).toContainText("Ivory");
  await expect(link).toContainText("$198");
  await expect(link.locator("s")).toHaveCount(0);
  await expect(link).toHaveAttribute("href", /color=Ivory/);
  await page.mouse.move(0, 0);
  await expect(link).toContainText("Espresso");
  await button(page, "Column Maxi Dress in Espresso").click();
  await ivory.hover();
  await link.click();
  await expect(page).toHaveURL(/color=Ivory/);
  await page.goBack();
  await ivory.focus();
  await page.keyboard.press("Enter");
  await button(page, "Quick view Column Maxi Dress").click();
  await expect(page.locator("dialog")).toContainText("Color · Ivory");
  await page.getByText("Full details").click();
  await expect(page).toHaveURL(/color=Ivory/);
  await button(page, "Espresso").click();
  await expect(page).toHaveURL(/color=Espresso/);
  await page.reload();
  await expect(page.locator(".purchase")).toContainText("$158.40");
  await expect(
    page.locator('.gallery img[aria-hidden="false"]'),
  ).toHaveAttribute("src", "/images/p0.webp");
  await page.goBack();
  await expect(page).toHaveURL(/shop\?category=Dresses/);
});

test("a slow color photo keeps the previous image until it can fade in", async ({
  page,
}) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.context().route("**/images/p12.webp", async (route) => {
    await held;
    await route.continue();
  });

  await page.goto("/shop?collection=autumn", { waitUntil: "domcontentloaded" });
  const coat = page.locator(".card").filter({ hasText: "Belted Trench Coat" });
  const photo = coat.getByRole("img");
  await coat.scrollIntoViewIfNeeded();
  await expect(photo).toHaveAccessibleName("Ivory Belted Trench Coat");
  await button(page, "Belted Trench Coat in Espresso").hover();
  await expect(coat.getByRole("link")).toHaveAttribute(
    "href",
    /color=Espresso$/,
  );
  await expect(coat.getByRole("status")).toHaveText("Loading Espresso photo…");
  await expect(photo).toHaveAccessibleName("Ivory Belted Trench Coat");
  await expect(photo).toHaveCSS("opacity", "1");

  release();
  await expect(photo).toHaveAccessibleName("Espresso Belted Trench Coat");
  await expect(photo).toHaveCSS("opacity", "1");
  await expect(coat.locator("img:visible")).toHaveCount(1);
  await expect(coat.getByRole("status")).toHaveCount(0);
});

for (const surface of ["Quick View", "product page", "card"] as const) {
  test(`${surface} keeps the last image during a slow failure and can retry the selected color`, async ({
    page,
  }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.context().route(
      (url) => url.pathname === "/images/p1.webp",
      async (route) => {
        if (new URL(route.request().url()).searchParams.has("retry"))
          return route.continue();
        await held;
        await route.abort();
      },
    );
    const card = page.locator(".card").filter({ hasText: "Column Maxi Dress" });
    await page.goto(
      surface === "product page"
        ? "/products/column-maxi-dress?color=Espresso"
        : "/shop?category=Dresses",
      { waitUntil: "domcontentloaded" },
    );
    if (surface === "Quick View")
      await button(page, "Quick view Column Maxi Dress").click();
    const frame =
      surface === "card"
        ? card.locator(".product-photo")
        : page.locator(".gallery .product-photo");
    const photo = frame.locator('img[aria-hidden="false"]');
    const scope =
      surface === "card"
        ? card
        : surface === "Quick View"
          ? page.getByRole("dialog")
          : page.getByRole("main");
    const ivory = button(
      page,
      surface === "card" ? "Column Maxi Dress in Ivory" : "Ivory",
    );
    await expect(photo).toHaveAccessibleName("Espresso Column Maxi Dress");
    await ivory.click();
    await expect(frame.getByRole("status")).toHaveText("Loading Ivory photo…");
    await expect(photo).toHaveAccessibleName("Espresso Column Maxi Dress");
    release();
    await expect(frame.getByRole("status")).toHaveText(
      "Ivory photo unavailable",
    );
    await expect(photo).toHaveAccessibleName("Espresso Column Maxi Dress");

    if (surface !== "card") {
      await expect(
        scope.getByRole("heading", { name: "Color · Ivory" }),
      ).toBeVisible();
      await expect(scope.locator(".purchase")).toContainText("$198");
      await button(page, "Zoom image").click();
      const zoom = page.getByRole("dialog", { name: "Image viewer" });
      if (surface === "product page") {
        const unavailable = zoom.getByRole("status");
        await expect(unavailable).toHaveText("Ivory photo unavailable");
        await expect(zoom.getByRole("img")).toHaveCount(0);
        await expect(button(page, "Zoom in")).toBeDisabled();
        for (const angle of ["Back", "Fabric & stitching", "On model"]) {
          await button(page, "Next photo").click();
          await expect(zoom.getByRole("img")).toHaveAccessibleName(
            "Ivory Column Maxi Dress · " + angle,
          );
        }
        await page.keyboard.press("ArrowRight");
        await expect(unavailable).toHaveText("Ivory photo unavailable");
        await expect(zoom.getByRole("img")).toHaveCount(0);
        await zoom.getByRole("button", { name: "Retry Ivory photo" }).click();
        await expect(zoom.getByRole("img")).toHaveAccessibleName(
          "Ivory Column Maxi Dress",
        );
        await expect(zoom.getByRole("img")).toHaveAttribute(
          "src",
          /p1\.webp\?retry=/,
        );
        await expect(button(page, "Zoom in")).toBeEnabled();
      } else {
        await expect(zoom.getByRole("img")).toHaveAccessibleName(
          "Espresso Column Maxi Dress",
        );
      }
      await zoom.getByRole("button", { name: "Close ×" }).click();
    }

    if (surface !== "product page")
      await scope.getByRole("button", { name: "Retry Ivory photo" }).click();
    await expect(photo).toHaveAccessibleName("Ivory Column Maxi Dress");
    await expect(photo).toHaveJSProperty("naturalWidth", 480);
    await expect(frame.getByRole("status")).toHaveCount(0);
    await expect(
      scope.getByRole("button", { name: "Retry Ivory photo" }),
    ).toHaveCount(0);
    if (surface === "Quick View") {
      await scope.getByRole("button", { name: "Close", exact: true }).click();
      await button(page, "Column Maxi Dress in Ivory").click();
      await expect(card.locator('img[aria-hidden="false"]')).toHaveAttribute(
        "src",
        /p1\.webp\?retry=/,
      );
    }
  });
}

test("gallery keeps keyboard navigation during loading, failure and retry", async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.context().route("**/images/p0.webp", async (route) => {
    await pending;
    await route.abort();
  });
  await page.goto("/products/column-maxi-dress?color=Espresso", {
    waitUntil: "domcontentloaded",
  });
  const opener = button(page, "Zoom On model");
  const viewer = page.getByRole("dialog", { name: "Image viewer" });
  const zoom = button(page, "Zoom in");
  try {
    await expect(opener).toBeEnabled();
    await opener.press("Enter");
    await expect(zoom).toBeEnabled();
    await zoom.focus();
    await page.keyboard.press("ArrowRight");
    await expect(viewer.getByRole("status")).toHaveText(
      "Loading Espresso photo…",
    );
    await expect(zoom).toBeDisabled();
    await expect(button(page, "Next photo")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(viewer.getByRole("img")).toHaveAccessibleName(/ · Back$/);
  } finally {
    release();
  }
  await button(page, "Enlarge photo").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(viewer.getByRole("status")).toHaveText(
    "Espresso photo unavailable",
  );
  await expect(button(page, "Previous photo")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(viewer.getByRole("img")).toHaveAccessibleName(/ · On model$/);
  await zoom.focus();
  await page.keyboard.press("ArrowRight");
  await expect(button(page, "Next photo")).toBeFocused();
  await viewer
    .getByRole("button", { name: "Retry Espresso photo" })
    .press("Enter");
  await expect(viewer.getByRole("img")).toHaveAccessibleName(
    "Espresso Column Maxi Dress",
  );
  await page.keyboard.press("ArrowRight");
  await expect(viewer.getByRole("img")).toHaveAccessibleName(/ · Back$/);
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});

test("gallery restores keyboard focus to the opener after Escape and the close button", async ({
  page,
}) => {
  await page.goto("/products/column-maxi-dress");
  const viewer = page.getByRole("dialog", { name: "Image viewer" });
  const back = button(page, "Zoom Back");
  const detail = button(page, "Zoom Fabric & stitching");
  await expect(back).toBeEnabled();
  await back.focus();
  await page.keyboard.press("Enter");
  await expect(viewer).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(viewer.getByRole("img")).toHaveAccessibleName(
    /Fabric & stitching/,
  );
  await page.keyboard.press("Escape");
  await expect(back).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(detail).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(viewer).toBeVisible();
  await button(page, "Close ×").click();
  await expect(detail).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(back).toBeFocused();
});

test("a failed first gallery image shows a placeholder and disables zoom until retry succeeds", async ({
  page,
}) => {
  await page.context().route(
    (url) =>
      url.pathname === "/images/p1.webp" && !url.searchParams.has("retry"),
    (route) => route.abort(),
  );
  await page.goto("/products/column-maxi-dress?color=Ivory");
  const gallery = page.locator(".gallery");
  await expect(gallery.getByRole("status")).toHaveText(
    "Ivory photo unavailable",
  );
  await expect(gallery.locator('img[aria-hidden="false"]')).toHaveCount(0);
  await expect(button(page, "Zoom image")).toBeDisabled();
  await button(page, "Retry Ivory photo").click();
  await expect(
    gallery.locator('img[aria-hidden="false"]'),
  ).toHaveAccessibleName("Ivory Column Maxi Dress");
  await expect(button(page, "Zoom image")).toBeEnabled();
  await expect(button(page, "Ivory").locator("img")).toHaveJSProperty(
    "naturalWidth",
    480,
  );
  await button(page, "XS").click();
  await button(page, "Add to bag").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".bagline img")).toHaveJSProperty(
    "naturalWidth",
    480,
  );
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await button(page, "Search").click();
  await page.getByRole("searchbox").fill("ivory dress");
  await expect(
    dialog.locator('.entry[href*="color=Ivory"] img'),
  ).toHaveAttribute("src", /\?retry=/);
});

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("a failed color photo and an older late response leave the last usable photo on screen", async ({
    page,
  }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.context().route("**/images/p48.webp", async (route) => {
      await held;
      await route.continue();
    });
    await page.context().route("**/images/p49.webp", (route) => route.abort());
    await page.goto("/shop?collection=autumn", {
      waitUntil: "domcontentloaded",
    });
    const tank = page.locator(".card").filter({ hasText: "Rib Tank" });
    const photo = tank.getByRole("img");
    await tank.scrollIntoViewIfNeeded();
    await expect(photo).toHaveAccessibleName("White Rib Tank");
    await button(page, "Rib Tank in Navy").tap();
    await expect(tank.getByRole("status")).toHaveText("Loading Navy photo…");
    await button(page, "Rib Tank in Beige").tap();
    await expect(tank.getByRole("status")).toHaveText(
      "Beige photo unavailable",
    );
    await expect(tank.getByRole("link")).toHaveAttribute(
      "href",
      /color=Beige$/,
    );

    release();
    await expect(tank.locator('img[src="/images/p48.webp"]')).toHaveJSProperty(
      "naturalWidth",
      480,
    );
    await expect(photo).toHaveAccessibleName("White Rib Tank");
    await expect(tank.getByRole("status")).toHaveText(
      "Beige photo unavailable",
    );

    await button(page, "Rib Tank in Navy").tap();
    await expect(photo).toHaveAccessibleName("Navy Rib Tank");
    await expect(tank.getByRole("status")).toHaveCount(0);
  });

  test("color fades follow the last tap and respect reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/shop?collection=autumn");
    const coat = page
      .locator(".card")
      .filter({ hasText: "Belted Trench Coat" });
    const photo = coat.getByRole("img");
    const ivory = button(page, "Belted Trench Coat in Ivory");
    const espresso = button(page, "Belted Trench Coat in Espresso");
    await expect(photo).toHaveCSS("transition-property", /opacity/);
    await espresso.tap();
    await ivory.tap();
    await espresso.tap();
    await expect(photo).toHaveAccessibleName("Espresso Belted Trench Coat");
    await expect(photo).toHaveCSS("opacity", "1");
    await expect(coat.locator("img:visible")).toHaveCount(1);
    await expect(coat.getByRole("link")).toHaveAttribute(
      "href",
      /color=Espresso/,
    );

    await page.emulateMedia({ reducedMotion: "reduce" });
    await ivory.tap();
    await expect(photo).toHaveAccessibleName("Ivory Belted Trench Coat");
    await expect(photo).toHaveCSS("transition-duration", "0s");
    await expect(coat.locator("img:visible")).toHaveCount(1);
  });

  test("outfit colors match the campaign and carry through quick view and bag", async ({
    page,
  }) => {
    await page.goto("/");
    await button(page, "Shop the look").tap();
    const look = page.locator("#shop-look");
    await expect(look.locator(".card small")).toHaveText([
      "Espresso",
      "White",
      "Camel",
      "Espresso",
    ]);
    await expect(look.locator(".card a img:visible")).toHaveCount(4);
    for (const [name, color, src] of [
      ["Single Button Blazer", "Espresso", "p8"],
      ["Rib Tank", "White", "tank-white"],
      ["Wide Leg Trousers", "Camel", "p7"],
      ["Slim Buckle Belt", "Espresso", "belt-espresso"],
    ]) {
      const card = look.locator("article").filter({ hasText: name });
      await expect(card.getByRole("img")).toHaveAttribute(
        "src",
        "/images/" + src + ".webp",
      );
      await expect(card.getByRole("link")).toHaveAttribute(
        "href",
        new RegExp("color=" + color),
      );
    }
    await look.getByLabel("Quick view Rib Tank").tap();
    await expect(page.locator("dialog")).toContainText("Color · White");
    await page.getByText("Full details").tap();
    await button(page, "Navy").tap();
    await button(page, "White").tap();
    await expect(page).toHaveURL(/color=White/);
    await page.reload();
    await expect(
      page.locator('.gallery img[aria-hidden="false"]'),
    ).toHaveAttribute("src", "/images/tank-white.webp");
    await button(page, "S").tap();
    await button(page, "Add to bag").tap();
    await expect(page.getByRole("dialog")).toContainText("White · S · $42");
  });
});

for (const width of [375, 1280]) {
  test(
    "checkout survives bag edits and a trip home at " + width + "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const main = page.getByRole("main");
      const click = (label: string) =>
        main.getByText(label, { exact: true }).click();
      await page.goto("/products/silk-neckerchief");
      await click("Add to bag");
      await page.getByRole("dialog").getByText("Checkout").click();
      await main.getByLabel("Full name").fill("Guest Demo");
      await main.getByLabel("Email").fill("guest@example.com");
      await click("Continue");
      await main.getByLabel("street").fill("12 Pine Street");
      await click("Edit bag");
      await button(page, "Increase quantity").click();
      await click("Checkout");
      await expect(main.getByLabel("street")).toHaveValue("12 Pine Street");
      await main.getByLabel("city").fill("Boston");
      await main.getByLabel("state").fill("MA");
      await main.getByLabel("ZIP").fill("02110");
      await main.getByRole("checkbox").uncheck();
      for (const [label, value] of Object.entries({
        street: "30 Elm Street",
        city: "Phoenix",
        state: "AZ",
        ZIP: "85001",
      })) {
        await main.getByLabel(label).last().fill(value);
      }
      await click("Continue");
      await main.getByLabel("Payment method").selectOption("Demo declined");
      await click("Continue");
      await click("Edit bag");
      await button(page, "Increase quantity").click();
      await main.getByLabel("Coupon").fill("AUTUMN10");
      await click("Apply");
      await expect(main).toContainText("$148.50");
      await page.getByRole("link", { name: "BARCILA", exact: true }).click();
      await expect(page).toHaveURL("/");
      await expect(
        main.getByRole("heading", { name: "The Autumn Edit" }),
      ).toBeVisible();
      await button(page, "Shopping bag").click();
      await page
        .getByRole("dialog")
        .getByRole("link", { name: "Checkout" })
        .click();
      for (const text of [
        "4. Review",
        "Guest Demo",
        "guest@example.com",
        "12 Pine Street",
        "30 Elm Street",
        "Demo declined",
        "Qty 3",
        "$148.50",
      ])
        await expect(main).toContainText(text);
      await click("Back");
      await main.getByLabel("Payment method").selectOption("Demo card");
      await click("Continue");
      await click("Place order");
      await expect(main).toContainText("Thank you, Guest Demo");
      await expect(main).toContainText("$148.50");
      await click("Continue shopping");
      await button(page, "Quick view Silk Neckerchief").click();
      await button(page, "Add to bag").click();
      await page.getByRole("dialog").getByText("Checkout").click();
      await expect(main.getByLabel("Full name")).toHaveValue("");
      await expect(main.getByLabel("Email")).toHaveValue("");
    },
  );
}

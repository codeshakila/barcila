import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

function orderPosts(page: Page) {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/orders"))
      posts.push(request.url());
  });
  return posts;
}

test("the storefront and search load when the browser denies session storage", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const posts = orderPosts(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get() {
        throw new DOMException("Storage access denied", "SecurityError");
      },
    });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "The Autumn Edit" }),
  ).toBeVisible();
  await button(page, "Search").click();
  await page.getByRole("searchbox").fill("silk neckerchief");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Silk Neckerchief/ })
    .click();
  await button(page, "Add to bag").click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Checkout" })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Checkout needs browser session storage",
  );
  await button(page, "Retry storage access").click();
  await expect(page.getByRole("alert")).toContainText(
    "Checkout needs browser session storage",
  );
  await expect(button(page, "Place order")).toHaveCount(0);
  expect(posts).toEqual([]);
  expect(errors).toEqual([]);
});

async function review(page: Page) {
  await page.goto("/products/silk-neckerchief");
  await button(page, "Add to bag").click();
  await reviewBag(page);
}

async function reviewBag(page: Page, useAccount = false) {
  const main = page.getByRole("main");
  await page.getByRole("dialog").getByText("Checkout").click();
  if (useAccount) {
    await button(page, "Use my account details").click();
    await expect(main.getByLabel("Email")).toHaveValue("demo@example.com");
  } else {
    await main.getByLabel("Full name").fill("Guest Demo");
    await main.getByLabel("Email").fill("guest@example.com");
  }
  await button(page, "Continue").click();
  await main.getByLabel("street").fill("12 Pine Street");
  await main.getByLabel("city").fill("Boston");
  await main.getByLabel("state").fill("MA");
  await main.getByLabel("ZIP").fill("02110");
  await button(page, "Continue").click();
  await button(page, "Continue").click();
  await expect(button(page, "Place order")).toBeEnabled();
}

test("a failed order reference write sends no order and preserves the review draft", async ({
  page,
}) => {
  const posts = orderPosts(page);
  await review(page);
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "bc-order-attempt:guest")
        throw new DOMException("Storage quota exceeded", "QuotaExceededError");
      setItem.call(this, key, value);
    };
    window.restoreOrderStorage = () => {
      Storage.prototype.setItem = setItem;
    };
  });
  await button(page, "Place order").click();
  await expect(page.getByRole("alert")).toContainText(
    "Checkout needs browser session storage",
  );
  await expect(button(page, "Place order")).toHaveCount(0);
  expect(posts).toEqual([]);
  await page.evaluate(() => window.restoreOrderStorage!());
  await button(page, "Retry storage access").click();
  await expect(page.getByRole("main")).toContainText("12 Pine Street");
  await button(page, "Place order").click();
  await expect(page.getByRole("main")).toContainText("confirmed");
  expect(posts).toHaveLength(1);
});

test("a failed reference deletion keeps the confirmed receipt visible and the bag locked", async ({
  page,
}) => {
  const posts = orderPosts(page);
  await review(page);
  await page.evaluate(() => {
    const removeItem = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (key) {
      if (key === "bc-order-attempt:guest")
        throw new DOMException("Storage access denied", "SecurityError");
      removeItem.call(this, key);
    };
    window.restoreOrderStorage = () => {
      Storage.prototype.removeItem = removeItem;
    };
  });
  await button(page, "Place order").click();
  const receipt = page.getByRole("main").getByRole("status");
  await expect(receipt).toContainText(/Order BC\w+ confirmed/);
  const confirmation = await receipt.textContent();
  await expect(page.getByRole("alert")).toContainText(
    "finish updating your bag",
  );
  await expect(button(page, "Place order")).toHaveCount(0);
  await button(page, "Shopping bag").click();
  const bag = page.getByRole("dialog");
  await expect(
    bag.getByRole("link", { name: "View confirmation" }),
  ).toBeVisible();
  await expect(
    bag.getByRole("button", { name: "Increase quantity" }),
  ).toHaveCount(0);
  await bag.getByRole("button", { name: "Close", exact: true }).click();
  await page.evaluate(() => window.restoreOrderStorage!());
  await button(page, "Retry storage access").click();
  await expect(receipt).toHaveText(confirmation!);
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(posts).toHaveLength(1);
});

declare global {
  interface Window {
    orderRequests: string[];
    firstReceipt?: string;
    deliverReceipt?: () => void;
    restoreOrderStorage?: () => void;
  }
}

// Keep the real MSW handler running. Only alter delivery of the first POST.
async function interrupt(page: Page, mode: "delay" | "lost" | "offline") {
  await page.evaluate((mode) => {
    const original = window.fetch;
    window.orderRequests = [];
    window.fetch = async (url, options) => {
      if (options?.method !== "POST" || !String(url).endsWith("/orders"))
        return original(url, options);
      window.orderRequests.push(
        new Headers(options.headers).get("Idempotency-Key") ?? "",
      );
      if (window.orderRequests.length > 1) return original(url, options);
      if (mode === "offline") throw new TypeError("Offline before send");
      const response = await original(url, options);
      window.firstReceipt = (await response.clone().json()).id;
      if (mode === "lost") throw new TypeError("Response lost after commit");
      await new Promise<void>((resolve) => {
        window.deliverReceipt = resolve;
      });
      return response;
    };
  }, mode);
}

test("a slow order stays locked through the drawer, bag and checkout remount", async ({
  page,
}) => {
  await review(page);
  await interrupt(page, "delay");
  await page.locator("main form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await page.waitForFunction(() => !!window.deliverReceipt);
  await button(page, "Shopping bag").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("temporarily read-only");
  await expect(dialog.getByText("Remove")).toHaveCount(0);
  await dialog.getByText("View bag").click();
  await expect(button(page, "Increase quantity")).toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Checkout", exact: true })
    .click();
  await expect(button(page, "Placing order…")).toBeDisabled();
  await expect(button(page, "Back")).toBeDisabled();
  await page
    .locator("main form")
    .evaluate((form: HTMLFormElement) => form.requestSubmit());
  const receipt = await page.evaluate(() => {
    window.deliverReceipt!();
    return window.firstReceipt!;
  });
  await expect(page.getByRole("main")).toContainText(receipt);
  await expect(page.getByRole("main")).toContainText("Thank you, Guest Demo");
  expect(await page.evaluate(() => window.orderRequests)).toHaveLength(1);
});

for (const reload of [false, true]) {
  test(
    "recover a committed order after " +
      (reload ? "reload" : "a lost response"),
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await review(page);
      await interrupt(page, reload ? "delay" : "lost");
      await button(page, "Place order").click();
      await page.waitForFunction(() => !!window.firstReceipt);
      const id = await page.evaluate(() => window.firstReceipt!);
      if (reload) await page.reload();
      else {
        await expect(button(page, "Place order")).toHaveCount(0);
        await button(page, "Check order status").click();
      }
      await expect(page.getByRole("main")).toContainText(id);
      if (!reload)
        expect(await page.evaluate(() => window.orderRequests)).toHaveLength(1);
      expect(
        await page.evaluate(() =>
          Object.keys(sessionStorage).filter((key) =>
            key.startsWith("bc-order-attempt"),
          ),
        ),
      ).toEqual([]);
      await button(page, "Shopping bag").click();
      await expect(page.getByRole("dialog")).toContainText(id);
      await expect(page.locator("dialog .bagline")).toHaveCount(0);
    },
  );
}

test("a request lost before sending can be retried with the same key", async ({
  page,
}) => {
  await review(page);
  await interrupt(page, "offline");
  await button(page, "Place order").click();
  await button(page, "Check order status").click();
  await expect(page.getByRole("main")).toContainText("12 Pine Street");
  await button(page, "Place order").click();
  await expect(page.getByRole("main")).toContainText("confirmed");
  const keys = await page.evaluate(() => window.orderRequests);
  expect(keys[0]).toBeTruthy();
  expect(keys).toEqual([keys[0], keys[0]]);
});

async function signIn(page: Page) {
  const main = page.getByRole("main");
  await main.getByLabel("Email").fill("demo@example.com");
  await main.getByLabel("Password", { exact: false }).fill("Barcila26");
  await button(page, "Sign in").click();
  await expect(main).toContainText("My account");
}

test("an unresolved account order survives logout, reload and sign-in without another POST", async ({
  page,
}) => {
  const main = page.getByRole("main");
  await page.goto("/account");
  await signIn(page);
  await review(page);
  await interrupt(page, "lost");
  await button(page, "Place order").click();
  await expect(button(page, "Check order status")).toBeVisible();
  const id = await page.evaluate(() => window.firstReceipt!);

  await button(page, "Account").click();
  await button(page, "Sign out").click();
  await expect(button(page, "Sign in")).toBeVisible();
  await page.reload();
  await button(page, "Shopping bag").click();
  const bag = page.getByRole("dialog");
  await expect(bag).not.toContainText(id);
  await bag.getByRole("link", { name: "Checkout" }).click();
  await expect(main.getByRole("alert")).toContainText("unfinished order");
  await expect(main).not.toContainText(id);
  await expect(main.locator("form")).toHaveCount(0);
  await main.getByRole("link", { name: "Go to account" }).click();

  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/orders"))
      posts.push(request.url());
  });
  await signIn(page);
  await button(page, "Shopping bag").click();
  await expect(bag).toContainText(id);
  await bag.getByRole("link", { name: "View confirmation" }).click();
  await expect(main).toContainText("Order " + id + " confirmed");
  await expect(button(page, "Place order")).toHaveCount(0);
  await button(page, "Account").click();
  await expect(main.locator("summary")).toHaveCount(1);
  await expect(main.locator("summary")).toContainText(id);
  expect(posts).toEqual([]);
});

test("a guest order cannot be resubmitted by signing in after a lost response", async ({
  page,
}) => {
  await review(page);
  await interrupt(page, "lost");
  await button(page, "Place order").click();
  await expect(button(page, "Check order status")).toBeVisible();
  const id = await page.evaluate(() => window.firstReceipt!);
  await button(page, "Account").click();
  await signIn(page);
  await button(page, "Shopping bag").click();
  const bag = page.getByRole("dialog");
  await expect(bag.getByText("Remove")).toHaveCount(0);
  await bag.getByRole("link", { name: "Checkout" }).click();
  await expect(page.getByRole("alert")).toContainText("unfinished order");
  await expect(page.getByRole("main")).not.toContainText(id);
  await button(page, "Account").click();
  await button(page, "Sign out").click();
  await expect(button(page, "Sign in")).toBeVisible();
  await button(page, "Shopping bag").click();
  await expect(bag).toContainText(id);
  expect(await page.evaluate(() => window.orderRequests)).toHaveLength(1);
});

test("a failed local bag write retains the order reference until reload clears the purchased items", async ({
  page,
}) => {
  const posts = orderPosts(page);
  await review(page);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage)
        throw new DOMException("Full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await button(page, "Place order").click();
  await expect(page.getByRole("alert")).toContainText(
    "finish updating your bag",
  );
  const status = page.getByRole("main").getByRole("status");
  const receipt = await status.innerText();
  expect(
    await page.evaluate(() => sessionStorage.getItem("bc-order-attempt:guest")),
  ).toBeTruthy();
  await page.reload();
  await expect(status).toHaveText(receipt);
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(
    await page.evaluate(() => ({
      key: sessionStorage.getItem("bc-order-attempt:guest"),
      bag: JSON.parse(localStorage.getItem("barcila-guest-v1")!).state.bag,
    })),
  ).toEqual({ key: null, bag: [] });
  expect(posts).toHaveLength(1);
});

test("a lost sign-in response and lost receipt recover under the authenticated account", async ({
  page,
}) => {
  const posts = orderPosts(page);
  await page.goto("/products/silk-neckerchief");
  await button(page, "Add to bag").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await button(page, "Account").click();
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = async (url, options) => {
      const response = await original(url, options);
      if (String(url).endsWith("/auth/login"))
        throw new TypeError("Login response lost");
      return response;
    };
  });
  await signIn(page);
  await button(page, "Shopping bag").click();
  await reviewBag(page, true);
  await interrupt(page, "lost");
  await button(page, "Place order").click();
  await expect(button(page, "Check order status")).toBeVisible();
  const id = await page.evaluate(() => window.firstReceipt!);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("bc-order-attempt:account:demo@example.com"),
    ),
  ).toBeTruthy();
  await page.reload();
  await expect(page.getByRole("main")).toContainText(id);
  expect(posts).toHaveLength(1);
});

test("order lookup still works when storage writes fail after submission", async ({
  page,
}) => {
  await review(page);
  await interrupt(page, "lost");
  await button(page, "Place order").click();
  await expect(button(page, "Check order status")).toBeVisible();
  const id = await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === sessionStorage)
        throw new DOMException("Full", "QuotaExceededError");
      write.call(this, key, value);
    };
    return window.firstReceipt!;
  });
  await button(page, "Check order status").click();
  await expect(page.getByRole("main")).toContainText(
    "Order " + id + " confirmed",
  );
  expect(await page.evaluate(() => window.orderRequests)).toHaveLength(1);
});

async function holdPasswordRecovery(page: Page) {
  await button(page, "Account").click();
  await page.getByRole("main").getByLabel("Email").fill("demo@example.com");
  await button(page, "Forgot password").click();
  await page.evaluate(() => {
    const fetch = window.fetch;
    window.fetch = async (url, options) => {
      const response = await fetch(url, options);
      if (String(url).endsWith("/auth/forgot-password"))
        await new Promise<void>((resolve) => {
          window.deliverReceipt = resolve;
        });
      return response;
    };
  });
  await button(page, "Open demo reset link").click();
  await page.waitForFunction(() => !!window.deliverReceipt);
}

test("returning from password recovery keeps the checkout draft and review step", async ({
  page,
}) => {
  await review(page);
  const main = page.getByRole("main");
  await button(page, "Back").click();
  await main.getByLabel("Payment method").selectOption("Demo declined");
  await button(page, "Continue").click();
  await holdPasswordRecovery(page);
  await page.goBack();
  await expect(button(page, "Sign in")).toBeEnabled();
  await page.evaluate(() => window.deliverReceipt!());
  await expect(page).toHaveURL("/account");
  await button(page, "Shopping bag").click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Checkout" })
    .click();
  await expect(main.getByRole("heading", { name: "4. Review" })).toBeVisible();
  await expect(main).toContainText("Guest Demo · guest@example.com");
  await expect(main).toContainText("Ship to 12 Pine Street, Boston, MA, 02110");
  await expect(main).toContainText("Bill to 12 Pine Street, Boston, MA, 02110");
  await expect(main).toContainText("Demo declined");
  await expect(button(page, "Place order")).toBeEnabled();
});

test("a late password reset request leaves an unresolved guest order recoverable", async ({
  page,
}) => {
  await review(page);
  await interrupt(page, "lost");
  await button(page, "Place order").click();
  await expect(button(page, "Check order status")).toBeVisible();
  const id = await page.evaluate(() => window.firstReceipt!);
  await holdPasswordRecovery(page);
  await page.goBack();
  await expect(button(page, "Sign in")).toBeEnabled();
  await page.goForward();
  await expect(button(page, "Open demo reset link")).toBeEnabled();
  await page.evaluate(() => window.deliverReceipt!());
  await expect(page).toHaveURL(/mode=forgot-password$/);
  await button(page, "Shopping bag").click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Checkout" })
    .click();
  await button(page, "Check order status").click();
  await expect(page.getByRole("main")).toContainText(
    "Order " + id + " confirmed",
  );
  expect(await page.evaluate(() => window.orderRequests)).toHaveLength(1);
});

test("a delayed guest receipt stays out of a newly signed-in account", async ({
  page,
}) => {
  await review(page);
  await interrupt(page, "delay");
  await button(page, "Place order").click();
  await page.waitForFunction(() => !!window.deliverReceipt);
  await button(page, "Account").click();
  await signIn(page);
  await page.evaluate(() => window.deliverReceipt!());
  await button(page, "Shopping bag").click();
  await expect(page.getByRole("dialog")).toContainText("Your bag is empty");
  await expect(page.getByRole("main")).toContainText("No orders yet");
  await expect(page.getByText("View confirmation")).toHaveCount(0);
});

test("concurrent submissions replay one receipt per key and reject different data", async ({
  page,
}) => {
  await page.goto("/account");
  await signIn(page);
  const result = await page.evaluate(async () => {
    const key = crypto.randomUUID();
    const address = {
      street: "12 Pine Street",
      city: "Boston",
      state: "MA",
      zip: "02110",
    };
    async function submit(id: string, qty = 1) {
      const response = await fetch("/api/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": id },
        body: JSON.stringify({
          name: "Sam Lee",
          email: "demo@example.com",
          payment: "Demo card",
          lines: [{ sku: "BC-9-0-0", qty }],
          coupon: "",
          shipping: address,
          billing: address,
        }),
      });
      return { status: response.status, receipt: await response.json() };
    }
    const [first, second] = await Promise.all([submit(key), submit(key)]);
    const conflict = await submit(key, 2);
    const missing = await submit("");
    const repeatPurchase = await submit(crypto.randomUUID());
    const history = await (await fetch("/api/v1/orders")).json();
    return { first, second, conflict, missing, repeatPurchase, history };
  });
  expect(result.first.status).toBe(200);
  expect(result.second).toEqual(result.first);
  expect(result.conflict.status).toBe(409);
  expect(result.missing.status).toBe(400);
  expect(result.repeatPurchase.status).toBe(200);
  expect(result.repeatPurchase.receipt.id).not.toBe(result.first.receipt.id);
  expect(result.history).toEqual([
    result.repeatPurchase.receipt,
    result.first.receipt,
  ]);
  expect(result.first.receipt).not.toHaveProperty("submission");
});

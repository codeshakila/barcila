import { expect, test, type Page } from "@playwright/test";

const url = "/products/column-maxi-dress";
const key = "barcila-reviews:column-maxi-dress";
const authors = (page: Page) => page.locator(".review-row strong");

test("review totals and filters wait for complete data and recover after a network failure", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    let mode = "hold";
    window.addEventListener("restore-reviews", () => {
      mode = "ready";
    });
    window.fetch = async (input, options) => {
      if (String(input).endsWith("/reviews")) {
        if (mode === "hold") {
          await new Promise<void>((resolve) => {
            window.addEventListener(
              "fail-reviews",
              () => {
                mode = "fail";
                resolve();
              },
              { once: true },
            );
            document.body.dataset.reviewsHeld = "true";
          });
        }
        if (mode === "fail") throw new TypeError("Offline");
      }
      return original(input, options);
    };
  });
  await page.goto(url);
  const stats = page.locator(
    ".review-average, .rating-bars, .review-toolbar, .review-link .review-stars",
  );
  await expect(page.locator("body")).toHaveAttribute(
    "data-reviews-held",
    "true",
  );
  await expect(page.locator(".review-summary-placeholder")).toBeVisible();
  await expect(stats).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("fail-reviews")));
  const retry = page.getByRole("button", {
    name: "Couldn’t load reviews. Try again",
  });
  await expect(retry).toBeVisible();
  await expect(page.locator(".review-skeleton")).toHaveCount(0);
  await expect(page.locator(".review-link")).toHaveText("Reviews");
  await expect(stats).toHaveCount(0);
  await writeReview(page, "Ari");
  await expect(authors(page)).toHaveText(["Ari"]);
  await expect(stats).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("restore-reviews")));
  await retry.click();
  await expect(authors(page)).toHaveText(["Ari", "Jo", "Alex"]);
  await expect(page.locator(".review-average strong")).toHaveText("4.7");
  await expect(page.locator(".review-link")).toContainText("3 reviews");
  await expect(page.locator(".rating-bars button")).toHaveText([
    /^5\s*2$/,
    /^4\s*1$/,
    /^3\s*0$/,
    /^2\s*0$/,
    /^1\s*0$/,
  ]);
  await page.getByRole("button", { name: "Filter by 4 stars" }).click();
  await expect(authors(page)).toHaveText(["Ari"]);
});

async function writeReview(page: Page, name: string) {
  await page.getByRole("button", { name: "Write a review" }).click();
  const form = page.getByRole("dialog", { name: "Write a review" });
  await form.getByRole("button", { name: "4 stars" }).click();
  await form.getByLabel("Display name").fill(name);
  await form.getByLabel("Your review").fill("The fabric drapes beautifully.");
  await form.getByRole("button", { name: "Save review" }).click();
}

test("Most recent keeps submission order when a temporary review is retried", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await Promise.all([page.goto(url), other.goto(url)]);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("barcila-reviews:") && document.body.dataset.full)
        throw new DOMException("Full", "QuotaExceededError");
      original.call(this, key, value);
    };
    document.body.dataset.full = "true";
  });
  await writeReview(page, "Ari");
  await page.evaluate(() => {
    delete document.body.dataset.full;
  });
  await writeReview(page, "Nora");
  const expected = ["Nora", "Ari", "Jo", "Alex"];
  await expect(authors(page)).toHaveText(expected);
  await expect(authors(other)).toHaveText(["Nora", "Jo", "Alex"]);
  const ari = page.locator(".review-row").filter({ hasText: "Ari" });
  await expect(ari.getByRole("status")).toContainText("Not saved");
  await expect(
    page.locator(".review-row").first().getByRole("status"),
  ).toHaveCount(0);
  const retry = ari.getByRole("button", { name: "Retry saving" });
  await page.evaluate(() => {
    document.body.dataset.full = "true";
  });
  await retry.click();
  await expect(ari.getByRole("status")).toContainText("Still not saved");
  await expect(authors(page)).toHaveText(expected);
  await page.evaluate(() => {
    delete document.body.dataset.full;
  });
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(ari.getByRole("status")).toHaveCount(0);
  await expect(authors(page)).toHaveText(expected);
  await expect(authors(other)).toHaveText(expected);
  await page.reload();
  await expect(authors(page)).toHaveText(expected);
});

test("two tabs keep both reviews, sync live and preserve older reviews after reload", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await page.goto(url);
  const legacy = [{ name: "Lee", stars: 5, text: "Lovely fit." }];
  await page.evaluate(
    ({ key, legacy }) => localStorage.setItem(key, JSON.stringify(legacy)),
    { key, legacy },
  );
  await Promise.all([page.reload(), other.goto(url + "?color=Ivory")]);
  for (const tab of [page, other])
    await expect(authors(tab)).toHaveText(["Lee", "Jo", "Alex"]);

  await writeReview(page, "Ari");
  await expect(authors(other).first()).toHaveText("Ari");
  await writeReview(other, "Nora");
  for (const tab of [page, other]) {
    await expect(authors(tab)).toHaveText(["Nora", "Ari", "Lee", "Jo", "Alex"]);
    await expect(tab.locator(".review-link")).toContainText("5 reviews");
  }
  await page.reload();
  await expect(authors(page)).toHaveText(["Nora", "Ari", "Lee", "Jo", "Alex"]);
  expect(
    await page.evaluate(
      (key) => Object.keys(localStorage).filter((k) => k.startsWith(key + ":")),
      key,
    ),
  ).toHaveLength(2);
  await other.goto("/products/point-collar-shirt");
  await expect(authors(other)).toHaveText(["Jo", "Alex"]);
});

test("concurrent posts survive refresh and storage updates preserve unsaved reviews", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await Promise.all([page.goto(url), other.goto(url)]);
  await Promise.all([writeReview(page, "Ari"), writeReview(other, "Nora")]);
  await page.reload();
  await expect(authors(page)).toHaveCount(4);
  await expect(authors(page).filter({ hasText: "Ari" })).toHaveCount(1);
  await expect(authors(page).filter({ hasText: "Nora" })).toHaveCount(1);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("barcila-reviews:"))
        throw new DOMException("Full", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await writeReview(page, "Sam");
  await writeReview(other, "Taylor");
  await expect(authors(page)).toHaveCount(6);
  await expect(authors(page).filter({ hasText: "Sam" })).toHaveCount(1);
  await expect(authors(other)).toHaveCount(5);
  await other.evaluate(() => localStorage.clear());
  await expect(authors(page)).toHaveText(["Sam", "Jo", "Alex"]);
});

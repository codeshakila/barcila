# Application architecture

src/main.tsx mounts React Router and TanStack Query. src/app/Layout.tsx owns shared navigation, drawers, metadata and the footer. The homepage, listing, search, product, wishlist and bag routes share catalog components. Checkout, account and information routes load dynamically.

src/app/config.ts holds brand settings. src/components contains shared controls. src/features/home owns campaigns. src/features/shop contains Zod contracts, pricing, filters, product views, guest state and checkout. src/features/account handles identity, preferences, addresses and orders. src/features/newsletter handles subscriptions.

The UI calls src/services/http.ts through typed services. Fetch handles JSON, same-origin cookies, abort signals, non-success responses and a ten-second timeout. TanStack Query caches remote responses and handles mutations. URL parameters hold listing state. Zustand persists guest SKU quantities, saved IDs, coupon, recent searches and recently viewed IDs in localStorage. A separate in-memory store holds the checkout form and step. Mock account data and a salted demo password verifier live in sessionStorage. The mock provides no access control outside this simulation.

## Mock REST contract

The default base is /api/v1. See src/mocks for response implementations and src/features/shop/contracts.ts and model.ts for schemas. Prices are integer cents. Product IDs double as URL slugs. A variant has a unique SKU, image, price, stock, color and size.

| Methods | Resource | Behavior |
| --- | --- | --- |
| GET | /products, /products/:id, /products/:id/reviews | Catalog, detail and sample reviews |
| GET | /categories, /categories/:category/products | Category names and matches |
| GET | /search | q, department, category, min, max, size, color, stock, sort, page, limit. Returns products and count |
| GET, POST, PATCH, DELETE | /cart, /cart/items, /cart/items/:sku | Read bag, add SKU and qty, update qty or remove |
| GET, POST, DELETE | /wishlist, /wishlist/:id | Read, save a product ID or remove |
| POST | /coupons/validate | Code returns a discount percentage |
| POST | /auth/login, /auth/register, /auth/logout, /auth/forgot-password, /auth/reset-password, /auth/verify | Simulated session lifecycle |
| GET, PATCH | /users/me | Profile, address book and preferences |
| GET, POST, PATCH, DELETE | /addresses, /addresses/:id | Address list and zero-based index operations |
| GET, POST | /orders | Session order history or checkout submission with an Idempotency-Key header |
| GET | /orders/attempt | Returns the receipt or JSON null for the current session and Idempotency-Key header |
| GET | /orders/:id | Current user’s order |
| POST | /newsletter, /contact | Validate and acknowledge without sending |

The mock cart and wishlist endpoints share the guest store with local controls. Guest changes remain local when mocks are disabled. Address edits use profile PATCH. Set sessionStorage key bc-fail-search to yes to simulate search failure, then remove it to retry.

## Order submission

The shared submission state in src/features/shop/orderSubmission.ts locks the bag before the first asynchronous operation. Navigation preserves the lock, including the bag drawer. Each purchase gets a UUID in the Idempotency-Key header. Pending references stay in sessionStorage under the signed-in account or guest scope. After a reload or sign-in, checkout checks the active scope for an unfinished attempt before accepting another submission. The client never automatically resubmits an order.

The client checks the current session before sending an order or looking up a receipt. A change of account clears the in-memory checkout draft. Because all accounts and the guest share one local bag, an unfinished attempt keeps the bag locked across sign-in and sign-out. Only the original session can view its receipt or retry the purchase.

The mock stores the receipt, key and a fingerprint of the validated request together in the current account or guest history in sessionStorage. Concurrent retries in the same tab return the original receipt. A different payload under a committed key returns 409. A lost response requires a status lookup. If the lookup returns null, another submission reuses the key in case the original request is still in transit. A definitive rejection releases the key.

Browsing can continue in memory when localStorage writes fail. After confirmation, checkout persists the cleared bag before removing the reference from sessionStorage. A failed cleanup keeps the receipt visible and the bag locked. Retrying cleanup does not submit another order. Receipt lookup needs only read access, even when storage is full.

This simulation is limited to a single browser tab. A real service needs durable, atomic enforcement per customer or guest session and key, including concurrent requests on different server instances. Apply the same protection to payment processing and provide a status lookup for uncertain outcomes.

## Production integration

Set VITE_ENABLE_MOCKS=false and VITE_API_BASE_URL to the trusted service root, then rebuild. Replace demo reset and verification actions with server-issued expiring links. Add authenticated cart synchronization, secure session cookies, CSRF protection, authorization, server validation, rate limits and data retention rules. Recalculate prices, check coupon eligibility and reserve inventory atomically at order submission. Require idempotent order creation and a hosted payment provider. Replace sample terms, imagery, policies and consent language before launch.

The preview uses noindex. Set absolute canonical and social URLs for the deployment origin. Generate a sitemap from public information routes and catalog slugs. Prerender public routes or migrate to SSR to deliver metadata, product and breadcrumb structured data without executing client JavaScript. Keep checkout, account and private routes out of the sitemap.

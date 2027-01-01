# BARCILA · Fashion storefront

A responsive fashion store built with React, strict TypeScript, Vite and Tailwind CSS. Browse 40 styles, filter by available variants, save favorites and complete a simulated checkout as a guest or returning customer.

![BARCILA catalog with product photography, prices and filters](docs/shop-1440.jpg)

| Screen | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
| Homepage | [View](docs/home-1440.jpg) | [View](docs/home-768.jpg) | [View](docs/home-390.jpg) |
| Catalog | [View](docs/shop-1440.jpg) | [View](docs/shop-768.jpg) | [View](docs/shop-390.jpg) |
| Product details | [View](docs/dress-1440.jpg) | [View](docs/dress-768.jpg) | [View](docs/dress-390.jpg) |
| Account | [View](docs/account-1440.jpg) | [View](docs/account-768.jpg) | [View](docs/account-390.jpg) |

React Router keeps filters and pagination in the URL. TanStack Query fetches and caches data from a mock REST API served by MSW. Zustand persists the guest bag and wishlist. Zod validates API responses and checkout details.

## Running the project

Use Node.js 24 and npm.

```sh
git clone https://github.com/codeshakila/barcila.git
cd barcila
npm ci
npm run dev
```

Open the localhost URL printed by Vite. The mock API starts automatically. Leave the terminal open while using the app and press Ctrl+C to stop the server.

## Try the store

- Use /shop to explore 40 products. Filter by department, category, price, stock, size and color. The query string preserves these selections along with sort, grid and page.
- Search from the header. Arrow keys move through suggestions. Enter opens the selection or submits a search.
- Open a product or use the plus control for quick view. Select a color and size, save a favorite or add to the bag.
- Apply AUTUMN10 for 10% off. Shipping is $8 or free on subtotals over $150 before discounts.
- Use fictional US details and a five-digit ZIP code. Choose Demo declined to test recovery or Demo card for success. No financial credentials are collected.
- Sign in at /account with demo@example.com and Barcila26, or register with fictional details. Verification and reset links run in the current tab. Sign in before ordering to see the order in your history.

## Development

- `npm run typecheck` and `npm run lint` check types and code quality.
- `npm run lint:fix` and `npm run format` apply automated fixes.
- `npm test` and `npm run test:coverage` run Vitest and React Testing Library. Coverage covers modules imported by unit tests.
- `npm run build` creates dist. `npm run preview` serves the production build on localhost, normally port 4173.
- Run `npm run test:e2e` after building. Playwright uses installed Google Chrome and starts a preview when needed.
- Deploy dist at the site root with an index.html fallback for client routes. MSW requires localhost or HTTPS. Use separate origins for demo and production.

## Design and architecture

Bodoni Moda sets editorial titles. DM Sans handles product names, controls and body text. Both are served locally. The Tailwind theme in src/styles.css defines type, spacing, colors and motion. src/shop.css covers commerce layouts. The homepage uses a portrait hero crop on phones. Catalog photography shows two colorways per style, one view per color. Some source crops have limited zoom detail.

Read [architecture and contracts](docs/architecture.md) before connecting an API. Copy .env.example to .env.local for overrides. Never include secrets in Vite variables.

## Limits

Campaign and product images were generated for this project. Prices, stock, policies, reviews, sales rankings and tracking details are fictional.

This is a client-rendered demo. Account data lasts for the tab session. The guest bag and wishlist are shared across accounts in one browser profile. Mock checkout validates inventory but does not reserve stock. Order tracking shows a simulated dispatch status. Email, contact, passwords, delivery and payment flows require real services before launch. The initial locale is US English and USD. Translation, RTL QA and currency conversion are future work.

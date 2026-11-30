# Simple Next.js Store

## Testing

This application uses a testing pyramid rather than repeating the same assertion at every level:

- **Jest** validates Zod form rules, formatting, and isolated route/action behavior quickly.
- **React Testing Library** covers customer-visible client behavior: signing in to add an item, revealing the review form, and checkout totals.
- **Playwright** exercises public browser routes and has an opt-in product-detail journey against a real, seeded test environment.

Run the suite with:

```bash
npm test
npm run test:coverage
npm run test:e2e
```

Install the browser once before running Playwright locally:

```bash
npx playwright install chromium
```

Copy `.env.example` to `.env.local` and supply only development/test credentials. Never use production database, Clerk, Supabase, or Stripe values. The Jest route tests mock Prisma and Stripe, so they do not contact external services or charge cards.

### Stripe payment status webhooks

The browser return route continues to retrieve the Checkout Session from Stripe. A signed webhook at `/api/webhooks/stripe` independently reconciles payment and refund events, so an order is still updated if the customer closes the checkout window before returning. Configure a Stripe endpoint for this URL and subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, and `charge.refunded`. Set its signing secret as `STRIPE_WEBHOOK_SECRET`; for local development, Stripe CLI can forward events with `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

In development, successful payments wait 10 seconds before reconciliation through either the webhook or browser return route, so the pending order state can be inspected. Production handling has no added delay.

To manually test webhook-only order completion in a disposable test environment, set `STRIPE_WEBHOOK_ONLY_TEST=true`. New Checkout Sessions then return directly to `/orders` instead of `/api/confirm`; the configured signed webhook must mark the order paid. Remove the setting after the test to restore browser-return reconciliation. This affects only Checkout Sessions created after the setting is applied.

Orders now track `paymentStatus` (`PENDING`, `PAID`, `FAILED`, `PARTIALLY_REFUNDED`, or `REFUNDED`) and `fulfillmentStatus` (`UNFULFILLED`, `PROCESSING`, `SHIPPED`, or `DELIVERED`). The customer order history includes unpaid attempts, with an order tracking overlay and a matching detail page for each order. When an admin starts processing a paid order, the store generates a shipment reference; admins then post shipped and delivered updates. The reference tracks updates in this store and is not connected to carrier scans. After deploying the schema changes, run `npm run db:push` against the intended database before serving the updated app.

`PLAYWRIGHT_PRODUCT_ID` enables the product-detail scenario. It must identify a product in a disposable seeded test database. The authenticated cart, order, and embedded Stripe checkout journeys are intentionally not run with ordinary local credentials: they require dedicated Clerk test accounts, isolated database cleanup, and Stripe test-mode configuration. When those are available, add an authenticated Playwright storage-state setup that reads `E2E_CLERK_USER_EMAIL` and `E2E_CLERK_USER_PASSWORD`; do not commit credentials or authentication-state files.

### Architecture notes

Catalog, cart, favorites, and orders are Server Components backed by Prisma. They are covered through server-action/route tests or browser tests instead of forcing them through a client-component renderer. Stripe is tested as a route-handler integration with a mocked SDK; confirmation asserts order/cart mutations but never contacts Stripe. The current application keeps cart-total calculation inside `updateCart`; extracting that calculation into a pure function would be the next high-value unit-test seam.

Coverage is a quality signal, not a release threshold. Generated UI primitives, Next runtime wiring, Clerk-hosted authentication pages, the live PostgreSQL connection, Supabase uploads, and Stripe's embedded iframe are intentionally excluded from this fast suite.

### Recommended CI order

1. `npx tsc --noEmit`
2. `npm test`
3. `npm run build`
4. Start a disposable, seeded test deployment and run `npm run test:e2e` with test-only environment variables.

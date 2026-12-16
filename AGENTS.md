# YMA Bouncy Castles — project guide for agents

Monorepo for the YMA website: a **Next.js 15 frontend** (`frontend/`) and an
**Express + MongoDB API** (`backend/`). Live at https://ymabouncycastles.uk,
API at https://api.ymabouncycastles.uk.

**Read this file before changing anything.** It holds the rules that are not
obvious from the code — invoice and email formats the business requires, the
deploy setup, and traps that have already bitten once.

## Build & deploy

- Hostinger builds **both apps from `main` automatically** on every push.
  Pushing to `main` deploys to production within minutes — for risky changes,
  work on a branch and merge when you're happy.
- Frontend app: root `/`, build `npm run build`, output `frontend/.next`.
- API app: build `npm run build:backend`, entry `backend/dist/server.js`.
- **Never set `PORT`** in the Hostinger API app's environment variables.
- Root scripts: `npm run build:backend`, `npm run build:frontend`,
  `npm run dev` (both via concurrently).

## Local setup

- `backend/.env` and `frontend/.env` are git-ignored and required — recreate
  them from the `.env.example` files if missing. The local backend talks to
  the **live database** and can send **real emails**: avoid test checkouts or
  status changes locally unless that is intended, or point `MONGO_URI` at a
  separate dev database.
- The admin login is **not in this repo** (it lives in `yma.txt` outside it).
  Never commit credentials.
- GitHub pushes from the original Windows machine needed WARP; on macOS that
  was not required.

## Working from more than one machine

The site is developed from two checkouts — the original Windows machine
(OpenChamber) and the user's MacBook (Cursor). Both push to `main`, which
deploys live. So:

- **Pull before you start** (`git pull`) and again right before pushing
  (`git pull --rebase`), so you never fight a push.
- Prefer a **branch + PR** for anything beyond a small fix; merges to `main`
  deploy within minutes.
- One machine at a time on the same area — overlapping edits to the same files
  cause merge conflicts.
- Uncommitted changes and `.env` files do **not** travel between machines;
  each checkout keeps its own. A new env var must be added to both local
  `.env` files and to Hostinger's app settings.
- Decisions and rules belong in this file (or `docs/`) so both machines and
  every agent read the same thing.

## Invoice rules

Single source of truth: `backend/src/app/modules/Order/invoice.renderer.ts`.
`renderInvoice*` feeds **every** surface — email HTML, email PDF attachment,
admin preview, customer download, bulk print. Never duplicate the invoice
markup elsewhere.

- The invoice must show **every choice made at checkout**: Delivery and
  Collection windows, "The product will be" (placement), Used by, Hire
  occasion (through `hireOccasionLabel()` — never the raw machine value),
  Purchase type, customer Notes (boxed, under the booking block), and the
  payment method. Business orders bill the **company first** in the
  "Billed to" block.
- Time windows in fee lines use the hyphen form: `Preferred Delivery Time
  (13-00)`.
- Multi-day bookings: `price` is the per-day rate and the line total covers
  every booked day (`price × quantity × days + extras`); the booking block
  adds a **Rate: £X/day** row when the stay is longer than one day. The
  checkout server computes the subtotal the same way (`quickCheckout`,
  `createOrder` and the admin item update). Orders placed before this fix
  stored a single-day subtotal — the invoice detects that (stored subtotal
  matches the flat sum) and keeps printing them as charged, **do not reprice
  them**.
- One fee line per **charged** window; amounts are clamped to the stored
  `deliveryFee` so the printed lines always reconcile with the Total.
- Totals block: every row **bold black**, a hairline between rows, a thick
  rule **above and below** the Total, amounts right-aligned, with a little
  air around the Total. A promo discount names its code: `Discount (CODE)`.
- Footer on every invoice: `PAYMENT DETAILS: YMA BOUNCY CASTLES LTD`,
  `SC: 20-25-19`, `AC:60465909`.
- Wording: "The product will be" with a **single colon** (matches the old
  WordPress invoices customers are used to).
- Order #1000 sits at £160 (both paid windows charged) — a deliberate,
  one-off correction; don't "fix" it back.

## Email flow per order

The customer receives **4 emails**, each with the invoice PDF attached:

1. Order confirmation — at checkout (the `orderConfirmed` template).
2. Invoice — at checkout, moments later.
3. Delivery reminder — 09:00 Europe/London, the day before the hire.
4. Thank-you — 10:00 Europe/London, the day after the hire.

Plus, only for first-time customers, one account/credentials email (no
invoice, no admin copy).

The admin (`ADMIN_EMAIL`) receives **exactly one email per order**: the
"🚨 NEW ORDER" alert at checkout, with the invoice PDF attached. Customer
emails are **never** BCC'd to the admin.

- Confirming an order in the dashboard sends **nothing** to the customer; the
  manual "Send invoice" button sends one on demand.
- Cancellation emails the customer only, with no invoice PDF.
- The morning-of reminder (07:00) was retired on request — do not re-add it
  without asking.

## Payments — cash only

Card payments were removed from the business. No customer-facing surface may
mention credit/debit cards or offer card options.

- Confirmation email: "Accepted: Cash Only"; bank-transfer orders get
  "Our team will email the bank details separately" / "Payment is due before
  delivery".
- Day-before reminder: "Payment Method: Cash on Delivery" + "Please have the
  payment ready when our driver arrives." — or "Bank Transfer" + "Payment is
  due before delivery." for bank-transfer orders.
- Bank transfer is offered only for **Business Use (School and Corporate
  event)** orders. The invoice shows "Bank transfer" and the SC/AC footer.
- Two dead templates still contain card wording (`emailTemplates.invoice` in
  `Order/email.service.ts` and an unused `generateInvoiceHtml` in
  `Order/order.service.ts`) — never sent; clean them if ever revived.

## Delivery slots (checkout)

One table drives everything: `DELIVERY_TIME_OPTIONS` in
`backend/src/app/modules/Order/order.interface.ts`.

- Free flexible window: value `"standard"`, label "Standard (9:00 AM – 12:00 PM)".
  (It used to be value `"09:00"` with an 8AM start; existing orders were
  migrated to `"standard"`.)
- Fixed times 9:30–11:30 AM and 12:00–7:00 PM every 30 min: **+£10** (the free
  window stays free — "Standard delivery 9AM to 12PM (Free)" costs nothing).
  9:00 AM is not a fixed slot: the free window already starts there. (An
  earlier free-morning-slots experiment was withdrawn — those were
  9:00–11:30 labelled "(Free)"; the paid 9:30–11:30 slots are the current
  approved list.)
- Keep these three option lists in step when slots change:
  `CheckoutForm.tsx`, `OrderDetailsModal.tsx`, `CustomerHistoryModal.tsx`.
- `normalize()` must not treat the word "free" as the standard window, and
  legacy "9am"/"09:00" inputs map to `"standard"`.

## Locations menu (header)

- The header "All Locations" menu is postcode → areas. Postcode is a button
  (no URL); the right pane lists area names linking to their **root** page
  `/<slug>` — never `/locations/<slug>`.
- Destinations are published core pages (`pagecontents` type core, isActive).
  An area is listed only when its root page exists: `servicePostcodes` is set
  only on those location records.
- Membership comes from `servicePostcodes` (Admin → Pages → Locations,
  "Postcodes served"); an area can serve several districts — Barnet under EN4
  and EN5, one page.
- Enfield root restoration: `/bouncy-castles-hire-in-enfield` is the canonical
  page (core record active); `/locations/bouncy-castles-hire-in-enfield` and
  `/locations/en1` 301 to it. Other areas' old /locations pages stay live
  until the separate redirect review.
- Restoring a converted area page needs **both**: set its core record
  `isActive: true` AND delete the `/<slug> -> /locations/<slug>` redirect the
  conversion created. Leaving the redirect in place keeps the root 301-ing
  away (43 pages were restored this way).
- The postcode execution sheet is the source of truth for area URLs and
  memberships: the menu links the sheet's final root slugs (singular/plural
  exactly as listed), old slugs 301 to them, and every retired
  `/locations/<slug>` twin 301s to its root page. 99 areas exist this way;
  11 were created with a generic three-section template (edit the copy in
  Admin → Pages → Core Pages as needed).
- `fetchLocations()` in `frontend/src/services/location.service.ts` rebuilds
  each location from a whitelist — any field the menu needs must be added to
  that normaliser, or the menu silently sees nothing ("No locations
  available").

## Availability & calendars

- A product booked for a date stays **in the catalogue**; its booked dates are
  blocked and shown **red (soft red circle)** on every product calendar —
  product page, catalog card quick-date picker, cart add-ons, admin customer
  history. Do not hide booked products from the catalogue list or the product
  page's Book button.
- Booked dates come from **Orders (status ≠ cancelled — pending included) AND
  Bookings (status ≠ cancelled/completed)**, every day of a stay inclusive
  (`getBookedDatesForProduct` in `product.service.ts`, used by the product
  payload and `getProductAvailability`). The checkout's double-booking check
  uses the same two collections (`collectBookedQuantities`).
- The shared `Calendar` (`components/ui/calendar.tsx`) paints `modifiers.booked`
  red and refuses a range selection that spans a booked day (toast).

## Order numbers

4-digit sequential (first was 1000) via the `counters` collection doc
`{ _id: "orderNumber" }`. When creating **test orders**, delete the order AND
that counter doc afterwards — the next order then resumes from the highest
real order number.

## Gotchas

- The CDN caches HTML for up to an hour; admin content edits can lag that
  long. `/api/revalidate` only clears Next's own cache, and a redeploy does
  NOT necessarily purge the CDN's HTML copy (observed on /checkout: new build
  live, page HTML still old for the CDN hour; unique query strings did not
  bypass it). For an immediate refresh, purge the cache in hPanel. Old hashed
  chunks keep being served after a deploy, so cached-HTML visitors do not
  break.
- A Hostinger frontend deploy can silently stall (backend rolls out in ~2
  minutes, frontend never appears). If the deployed bundle has not changed
  ~15 minutes after a push, an empty commit (`git commit --allow-empty`)
  re-triggers the pipeline and it lands within minutes. If even that has no
  effect after ~15 minutes, the pipeline itself is stuck: check hPanel →
  the website → Deployments/build log and redeploy from there (observed
  2026-12-06: two pushes + an empty commit produced no new bundle at all).
- Storefront product pages render **client-side** (the visible content is in
  the RSC payload, not the static HTML) — verify in a real browser, not by
  fetching the HTML.
- `nodemon` does not watch `.env` — restart the dev server after env changes.
- Live order/email templates live in
  `backend/src/app/modules/Order/email.service.ts`; the Checkout module holds
  legacy duplicates. Check which one a send function actually uses before
  editing.
- For email tests without sending: stub `sendEmail` on the compiled
  `utils/resendEmail.service.js` before requiring the email service, then
  inspect the captured message.
- Invoice documents (the bulk print page, the bulk PDF and the single-order
  download) are opened through short-lived signed links minted by
  `/orders/admin/invoices/links` — iPhone browsers block blob-URL tabs and
  pop-ups raised after an await. Keep new invoice actions on that pattern;
  `invoiceLinkAuth` is the middleware that accepts the scoped `?token=`.

## Docs

- `docs/SEO-head-tags-fix-spec.md` — metadata-in-head fix, implemented and
  verified.
- `docs/SEO-visibility-plan.md` — what's done and what's left for search/AI
  visibility.

## Open items

- Register the Google OAuth callback URL
  (`https://ymabouncycastles.uk/api/v1/auth/google/callback`) in Google Cloud
  Console — the code is fixed; the callback registration is the missing step.
- Wire `GOOGLE_REVIEW_URL` (the thank-you email's review link).
- Google Search Console / Bing verification + sitemap (driven by env vars).
- Google Business Profile + reviews.
- Rotate secrets that have appeared in working trees; review `npm audit`
  (known advisories pending).
- Location pages have ~73% overlapping wording — needs content work.

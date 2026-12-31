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
  (no URL); the right pane lists area names linking to their
  **`/locations/<slug>`** page. (Reversed from root links on 2026-12-26 per
  the client's `YMA changes.pdf`: every menu URL now carries `/locations/`.)
- Destinations are published core pages (`pagecontents` type core, isActive).
  An area is listed only when its core page exists: `servicePostcodes` is set
  only on those location records.
- **What serves at `/locations/<slug>`:** the area's **core page content**
  (Admin → Pages → Core Pages) whenever that record is active — the route
  renders it with the core wording and a `/locations/<slug>` canonical. Only
  areas without an active core record (e.g. Ongar, whose core page is off)
  fall through to the location-page renderer (Admin → Pages → Locations).
  Decision: the client chose "keep current wording", so core content wins —
  do not flip this priority without asking.
- **Root URLs redirect:** `/<slug>` → `/locations/<slug>` (301) for all 99
  menu areas, applied through the `redirects` collection. Alias redirects
  (postcode districts, old slugs) target `/locations/<slug>` directly so they
  land in one hop. The flip is done by
  `backend/scripts/flip-location-redirects.mjs` (report-only by default,
  `--apply` to write) — rerun it whenever a new area gets its root page.
  **Run it only after the frontend that serves core content at
  `/locations/<slug>` is deployed**, or the root pages would301 to location
  pages with different wording.
- Membership comes from `servicePostcodes` (Admin → Pages → Locations,
  "Postcodes served"); an area can serve several districts — Barnet under EN4
  and EN5, one page.
- Restoring a converted area page now means: set its core record
  `isActive: true` (content appears at `/locations/<slug>`; the root URL
  keeps301-ing there). The old rule — deleting a `/<slug> -> /locations/<slug>`
  redirect to un-block the root — applied when root pages were canonical and
  is obsolete.
- The postcode execution sheet is the source of truth for area URLs and
  memberships: the menu links the sheet's slugs (singular/plural exactly as
  listed) under `/locations/`, and old slugs 301 to the final URL. 99 areas
  exist this way; 11 were created with a generic three-section template
  (edit the copy in Admin → Pages → Core Pages as needed).
- `fetchLocations()` in `frontend/src/services/location.service.ts` rebuilds
  each location from a whitelist — any field the menu needs must be added to
  that normaliser, or the menu silently sees nothing ("No locations
  available").
- The sitemap lists core area pages at `/locations/<slug>` (their final
  URL) and non-location core pages at the root.

## Heading typography defaults

The site's default heading scale lives in ONE place:
`frontend/src/lib/blocks/headingDefaults.ts` (`HEADING_DEFAULTS`):
**H1 26→32px, H2 22→28px, H3 20, H4 17, H5 16, H6 14 (mobile → desktop at
640px), line-height 1.25, letter-spacing −0.02em.** It feeds four surfaces —
keep them in step by editing that file, never per block:

- the admin Typography panel pre-fills the H1–H6 tab fields from it;
- new Heading blocks (and pasted headings) bake it into `styles.typography`;
- `globals.css` applies the same sizes in `@layer base` via
  `.cms-page :where(h1…h6)` — deliberately layered so Tailwind size
  utilities, `.cms-content` / `.rich-text-content` wrapper rules and any
  block's saved styles still win;
- `backend/scripts/reset-heading-typography.mjs` bakes it into the DB
  (report-only by default, `--apply` to write).

`fontSizeDesktop` on `TextStyle` emits a `@media (min-width:640px)` rule in
`blockStyles.ts` (only when it differs from the mobile size). Level buttons
on a heading block move **baked default** styles to the new level; styles the
author customized stay put.

**Run the reset script only AFTER the frontend with these defaults is
deployed** (same rule as the redirect flip) — otherwise headings whose old
overrides were deleted would render with no defaults at all.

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

- **The page editors keep their own history.** Every save that actually changes
  a `PageContent` record snapshots the pre-save state first (last **10 per
  page**, no-op saves skipped); the Revisions panel at the bottom of the Core
  and Locations editors can restore any of them, and a restore revalidates the
  live paths (same ~15–40 s to live as a save). Restoring is itself recorded,
  so it is undoable. Revisions cover the **sections + SEO/active fields only**
  — the Locations editor's *Details* fields (Meta Title etc.) live in the
  `Location` model and are not snapshotted. Admin-only endpoints:
  `GET/POST /page-content/key/:type/:key/revisions[...]`.
- **Content saves are near-live.** Every page-content/location save fires
  `revalidatePaths()` (path + fetch tag), so the next fetch sees the edit:
  measured **15–40 s** on 2026-12-31 through the Core editor, the Locations
  editor (both "Save Page Sections" and "Save Changes") and a repeat edit on an
  already-warm CDN — no 5-minute ISR wait, no manual purge needed. What still
  bites is the **browser's own copy**: responses are
  `Cache-Control: public, max-age=3600`, so a tab/returning visitor can show
  the old page for up to an hour — hard-refresh (Ctrl+Shift+R) after editing.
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
- The WYSIWYG editor can save **tags-only junk** (`<p></p>`, `<p><br></p>`)
  when a field is "cleared" — truthy checks like `field.trim()` then render
  an empty block (Ongar's description put a ~140px blank gap under the H1).
  `isEmptyCopy()` in `components/blocks/Copy.tsx` treats tags-only values as
  empty (an `<img>` still counts as content); use it for any copy-field
  truthiness check, and `Copy` now applies it automatically.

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
- Hostinger's lsnode **exits each app after 300s without a request**
  (`lsnode: no request in 300 seconds, exit.`). The first request during the
  restart window (observed up to ~60s) is refused, so an admin save then
  fails with "Failed to save page sections" for a payload that was never
  sent — the endpoint itself is fine (observed 2026-12-29 23:42). Both apps
  keep themselves warm with a 4-minute self-ping: `frontend/src/instrumentation.ts`
  → `/api/health` (no-store) and `backend/src/server.ts` → `/healthz`.
  Don't remove them — a `[keep-alive] GET ...` line in each app's runtime
  logs confirms the timer runs, and on the frontend a
  `[health] keep-alive ping received` line (the pinger's `?t=` marker) proves
  the ping actually traversed hcdn + lsnode back into the process.
  Page-content and location saves additionally retry
  network errors/5xx for ~67s (`withTransientRetry` in
  `frontend/src/api/retry.ts`), which also covers deploy restarts that no
  keep-alive can prevent. Note `instrumentation.ts` must live in `src/` here
  (Next derives its scan root from the parent of `src/app`).
  After a deploy you may still see an occasional
  `lsnode: no request in 300 seconds, exit.` ~300s after a second
  `[keep-alive] GET ...` boot line: requests pin to one process through
  hcdn's upstream connection, so a duplicate spawned during rollout receives
  nothing and dies — harmless as long as `ping received` lines keep arriving
  on the 240s cadence for the process that serves traffic.

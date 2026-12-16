# High Grade - redesign pitch with a Blaze-style menu

A static, platform-free redesign concept for **High Grade**, a storefront cannabis dispensary: order ahead, pick up in
store. This is the [High Grade redesign pitch](https://github.com/mikko-creator/highgrade-redesign) with two changes: its
menu now follows the layout of the Blaze online store, as a demo, and it no longer offers delivery.

**High Grade does not deliver** (the owner, 2026-12-07). The brand mockup the pitch started from was laid out as a delivery
service, so its delivery wording, delivery hours, delivery areas and area pages were taken out. `src/build.mjs` stops
the build if any built file says or suggests delivery.

- **Preview (noindex):** https://sgen-sites.github.io/highgrade-redesign-blaze-v4/
- **The menu:** https://sgen-sites.github.io/highgrade-redesign-blaze-v4/shop/
- **Version:** this is V4 (16 Dec 2026): V2's storefront in black and white, with black and white sections
  alternating, so the two can be compared, and with [twelve additions](#what-v4-adds) that lead with the store's deals,
  collect phone numbers and emails, and explain its rewards. V2, the dark version, is at
  https://sgen-sites.github.io/highgrade-redesign-blaze-v2/ and stays as it was in
  [SGEN-Sites/highgrade-redesign-blaze-v2](https://github.com/SGEN-Sites/highgrade-redesign-blaze-v2). V1 stays as it was in
  [SGEN-Sites/highgrade-redesign-blaze](https://github.com/SGEN-Sites/highgrade-redesign-blaze).
- **Design:** V2's "NOIR PLATINUM" - glassmorphism x tenebrism on High Grade's brand (the raised platinum HIGH GRADE
  logo, black, white, platinum `#d3d6db`, pinks, NATS / Poppins / Montserrat) - shown in black and white: black sections
  alternate with white ones, the header, the menus and the photo tiles stay black. `"theme": "bw"` in
  `src/content/site.json` switches the colours. With it off, with the additions switched off and with V2's address,
  storage keys and policy date in place of V4's, the build is V2's byte for byte (that is what `tools/dark-parity.mjs`
  builds and compares).
  See [docs/DESIGN.md](docs/DESIGN.md).
- **Architecture:** the information architecture of a large multi-state dispensary operator's site (utility bar, nav
  order, mega menus, footer columns, page types, URL patterns), carrying the content of the brand mockup this pitch
  started from.
- **Imagery:** the High Grade logo, the product photos and brand art from the mockup, plus AI-generated illustrative
  stills and one motion loop ([docs/MEDIA.md](docs/MEDIA.md)).

## What V4 adds

Each addition has its own switch in `src/content/features.json`. `"on": false` takes it out of every page at the next
build, with its stylesheet, its script and its lines in the privacy policy. When that changes the policy's text, set its new
date too (`privacy.effective` in `src/content/site.json`); nothing else has to change.

| Switch | What a visitor gets | What else can be set beside it |
|---|---|---|
| `deals` | The week's deals lead the home page: today's deal large, with its brands and two of their products, and the next six days in a row below it, each with its date. The Deals page has the same week, and two slides lead the menu's banner | `view`: `week` (that one) or `days` (one day at a time). `switcher`: `true` puts both on the home page, with a control to pick one, for a preview |
| `dealStrip` | Today's deal in one line under the header, on every page but the home page | |
| `announcement` | A bar at the very top, for a message such as "High Grade is now hiring. Apply here". Closed, it stays away for the rest of the visit | `text`, `cta`, `href`, and `id`: give a new message a new one, so people who closed the last one see it |
| `careers` | The Careers link in the footer stands out | `tag`: the words next to it |
| `rewardsPopup` | The rewards sign-up, which opens by itself once per visit, after the 21+ answer and the cookie choice, and never again for someone who has signed up | `afterSeconds` |
| `leadMagnets` | "Remind me" on each day's deal, and the first-customer offer between two rows of the menu | |
| `rewards` | How points work and what they get you, on the Rewards page | |
| `access` | An accessibility button on every page: larger text, higher contrast, underlined links, no motion. The choices are remembered | |
| `account` | The My account page: sign in with a phone number or an email and a code (there are no passwords), what a member sees, and the sign-up | |
| `events` | A month calendar of vendor days and store-wide sales on the Events page | |
| `doctor` | The partner doctor's place on the medical card page, "to be announced" | |
| `ageWeek` | The 21+ answer is remembered for a week | `days` |

To see the site without something before deciding, leave the file alone and build a second copy:
`node src/build.mjs --out tmp/without --feature-off rewardsPopup,announcement` (or `--features-off` for all of them).

**Deals run by the calendar.** "Today" is the day in Los Angeles. Add `?today=2026-12-19` to any address to see the site as
it looks on that date, a store-wide sale day for example.

### Sample data

What the store has not confirmed yet is a sample: brands are called "Sample ...", and a note says so wherever the numbers are.

| File | What it holds | Where it shows |
|---|---|---|
| `src/content/weekly-deals.json` | each weekday's percentage, brands and up to two products of the menu; the store-wide sale, its products and its days, written as "the first and third Saturday of the month" | home page, Deals, the strip, the menu's banner, the calendar, the reminder |
| `src/content/events.json` | the vendor days: title, time, one line, and a rule for the days | the calendar |
| `src/content/rewards.json` | points per dollar, what points get you, and the sample member with past orders | Rewards, My account |
| `src/content/menu.json` | the demo menu ([below](#the-menu)) | Shop |

To replace the first three: put the real values in, set `"sample"` to `false` and empty the `"note"`; the notes go with the
next build. The sample member on My account stays a sample until the page is connected.

The build checks the week and stops, saying what is wrong, when a weekday is missing or there twice, a percentage is not
between 1 and 99, a day has no brands, or a product is not on the menu, not from one of that day's brands, there twice or
the third one. A day may have no products: its card then has no picture.

## The menu

The order of things is Blaze's; the look, the words and the pictures are High Grade's.

- **Menu page:** pick-up bar (where and when an order is picked up), announcement, offers banner, category tiles, Sort and
  Filter, "Recommended", one row per category, brands.
- **Category pages:** category pills, format pills, Sort and Filter, the product grid, then the short guide.
- **Product pages** (36): picture with zoom, THC / CBD / type, price with its deal, quantity, "Add to cart", more products.
- **Everywhere:** a cart panel from the right and a search panel from the top.

**It is a demo. Nothing is connected to Blaze or to a point of sale, and nothing can be ordered.** No Blaze code, logo, data
or picture is used. Filters, sorting, search and the cart work in the browser; "Checkout" only says that the cart is not
connected.

| Products | What is real | What is a placeholder |
|---|---|---|
| Watermelon Sherbert, Crescendo | name, pack photo, price and deal (from the brand mockup); Crescendo's THC and CBD (from its printed label) | nothing |
| High Fives Strawberry Pre-Rolls | pack photo (from the brand mockup) and the deal | the price |
| the 33 products of brands called "Sample ..." | the deals that apply to them | name, pack, price, THC and CBD |

All of it is in `src/content/menu.json`, which a live menu feed would replace. `docs/DESIGN.md` has the menu's rules and
`tools/sample-packs/` the drawn packs.

## What is in the pitch

Home; Shop (the menu), five category pages and 36 product pages; Deals (the week's deals, the menu's, and the first-customer
and refer-a-friend offers); Rewards (the sign-up, how points work and what they get you); My account; blog hub; medical card
and California law pages (official sources linked); About, Contact (pick-up hours and the address), FAQ, Events (the month
calendar), Careers; the privacy policy and two legal placeholders (Terms & Conditions, Disclaimer); site map; 404. 62 pages
in all.

Every page has a cookie bar. On a first visit it comes up after the 21+ question and asks for **Accept** or **Essential
only**; **Cookie settings**, in the footer and in the privacy policy, brings it back. The site sets no cookies and runs no
analytics today: the choice is kept in the browser so analytics, if added later, runs only after Accept.

Every form on the preview is a demo and sends nothing. The new sign-ups have one field, "Phone number or email", and the line
under it says what signing up means: marketing messages, message and data rates, STOP to opt out. The business name,
address and phone are the store's Google Business Profile's (2026-12-09; the home page's headline is that name). Pick-up
hours (the profile lists none yet), the licence number, the offers, the [sample data](#sample-data), Terms & Conditions and
the Disclaimer are to be confirmed with High Grade before launch. The privacy policy is written to the site as built: it names
every form and everything kept in the browser, follows the switches above, and is for counsel to review.

## Build

Node 18+ and `cwebp` on PATH; no npm dependencies.

```bash
node src/build.mjs            # -> dist/
node tools/serve.mjs --root dist --port 8080 --not-found 404.html
node tools/link-check.mjs --dir dist                        # every internal link and #anchor
node tools/menu-check.mjs --base http://127.0.0.1:8080      # drives the menu in headless Chrome (Node 22+)
node tools/v2-revisions-check.mjs --base http://127.0.0.1:8080  # the 2026-12-09 revisions, rendered checks too
node tools/v4-check.mjs --dir dist                          # V4's colour checks on the built files (--base adds the rendered ones)
node tools/features-check.mjs --base http://127.0.0.1:8080  # the additions, one file each in tools/feature-checks/
node tools/dark-parity.mjs                                  # theme and additions off, V2's address, keys and policy date: the build must equal V2's
```

The checks follow the switches in `src/content/features.json`; a build made with `--feature-off` is checked with the same
option. `features-check` also builds the site without each addition and looks for anything left behind (`--only switches`),
and while the whole week is the picked view of the deals it checks the other one on a copy of the site that shows both.

`src/content/site.json` holds every brand fact with the place in the mockup it came from; `src/content/menu.json` the
demo menu; `src/content/ia.json` the navigation, mega menus and footer; templates are in `src/theme/` (the menu:
`menu.mjs` and `shop.mjs`; the additions: `features.mjs`, which says where they go, and `feat-*.mjs`), styles in
`src/styles/` (`menu.css`, `feat-*.css`), scripts in `src/scripts/` (`menu.js`).

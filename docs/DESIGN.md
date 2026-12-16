# Design system: "Noir Platinum"

A redesign for High Grade: its brand (the raised platinum HIGH GRADE logo, black, white, platinum `#d3d6db`, the
pinks `#edb6c2` / `#e28197`, red `#bc2426` for discount numbers; NATS, Poppins and Montserrat) set in a
glassmorphism x tenebrism look, on the information architecture of a large multi-state dispensary operator's site.

Platinum replaced an earlier gold palette one for one at the same luminance (`tmp/hg/platinum-css.mjs` in the
workspace), so every contrast ratio stayed where it was. The token names (`--sun`, `--gold`, `.band--sun`,
`.glass--sun`) were kept.

## The black-and-white look (V4)

V4 shows this system with white sections between black ones; `"theme": "bw"` in `src/content/site.json` turns it on.

- **White:** the content sections (each page's list is in the tone map), with their panes and the side panels, text in
  black. On white the accent is black, not platinum. **Black:** the header, the menus, the footer, the age gate, the
  hero of each page, and the brand, offer and sign-up sections.
- The white values live in `src/styles/paper.css`, section 1 (the colour tokens, re-declared on the white section).
- Photo tiles and the cards that sit on a photo stay black on a white section (the "islands", section 3 of the same
  file), so a photo is never washed out and its caption keeps its contrast.
- Every section of a page has a place in the tone map, `src/lib/tones.mjs`: 'W' turns white, 'B' stays black. A page
  whose sections are not the ones listed there, or a new section without an entry, stops the build.
- Photos keep their colour; only the surfaces around them change.
- With the theme off, the dark look described in the rest of this document is unchanged.

## What V4 adds

Twelve additions, each with its own switch (`src/content/features.json`; the README lists them). They keep to this system,
in both looks, and these are the rules they bring:

- **The deals come first.** The week's deals are the home page's first section, right under the header, on white, and the
  loudest thing on the site. Today is one wide black card: the percentage in NATS set like a price tag ("% OFF" in two lines
  beside the figure), the day and its date, all of its brands, two products of theirs, "Shop today's deals" and "Remind me".
  Below it the next six days stand in one row, in the order they come, each with its date: six equal cards with the
  percentage in red, one product, the brands and the reminder. From 1024 px all six fit (with larger text, on wider
  screens than that); below it the row is swiped sideways, and a part of the next card is always in view. The page itself
  never scrolls sideways. Under the row one line names the next store-wide sale. Every card measures itself, so its number
  fills it at any width. The hero, with the page's `<h1>`, follows on black; its small offer rotator and the three deal
  cards lower down make way.
- **The other view of the week,** one day at a time (the day and its percentage from edge to edge, the brands as equal tiles,
  the week on seven buttons), is kept behind `"view": "days"`. Its stylesheet and script ship only while it is on the page:
  as the picked view, or with `"switcher": true`, which shows both views with a control to pick one.
- **Red has one meaning: a discount.** Percentages are red on white. Inside a line of text a percentage is a small red
  pill with white letters, readable on any ground. The one solid red surface is a store-wide sale: that day's card is red
  with white letters, in the row and, on the day itself, as the wide card. Today is black with white letters, its
  percentage too, because red on black is hard to read. The month calendar on the Events page keeps to the
  same: a sale day is red, a vendor day black, today has a black frame, days gone by are grey; on phones the days carry
  marks and the words are in the list below.
- **Blue has one place: the accessibility button** (`#0b5cd6`, bottom left, with a white ring so it shows on
  black and on white; 48 px, and 36 px inside the page's margin from 1024 px up). It stands still: below 1024 px it picks its
  place once, as a page opens, up to 160 px above its corner when that would cover a heading, a price or something to press.
- **Bars:** the announcement is platinum with black text, above the top bar; today's deal is one white line under the
  header. Both scroll away with the page; the header stays.
- **Panels:** the accessibility panel opens from the left, like the filter. The reminder and the rewards sign-up stand in the
  middle, on phones as a sheet from the bottom edge. The sign-up is the only panel that opens by itself: once per visit, in a
  quiet moment, never over another panel or while someone types.
- **Buttons use the space they have** (in the black-and-white look). On phones every row of buttons fills its line: one is as
  wide as its row, two share it in halves where both labels fit, otherwise they stand under each other. At every width a
  form's button is as wide as its fields, and a button in a small card fills the card. Rows in open sections keep their own
  widths on larger screens. No label breaks onto a second line.
- **The new sign-ups have one field,** "Phone number or email", so nobody has to give a number to join. Between the field and
  the button stands the line that says what signing up means. (The job application is no sign-up: it asks for both.) There is
  no password field anywhere.
- **Samples look like samples.** Sample brands are called "Sample ...", and the note of the data file stands in every section
  that shows its numbers.
- **What a visitor chose does not flash.** The day, a closed announcement and the accessibility choices are attributes of
  `<html>`, set by a short script in `<head>` before the first paint; the stylesheets do the rest. The week is put in its
  order, with its dates, right behind its markup, before it is painted, and moves on by a day at midnight in Los Angeles.
  Without scripts the whole week (seven cards alike, Monday to Sunday), the events in words and the forms that stand on a
  page are still there.

**How a switch works.** The page templates call a slot where an addition goes (`src/theme/features.mjs`); a slot whose switch
is off returns nothing. The parts are in `src/theme/feat-*.mjs`, their styles in `src/styles/feat-*.css`, their behaviour in
scripts of their own. The two lists at the top of `features.mjs` say which stylesheet and which script ship for which
additions. A new one needs its switch, its slot, its files in those lists, its sections in the tone map (`on` in
`src/lib/tones.mjs`), its lines in the privacy policy (`src/theme/privacy.mjs`) if it asks for or keeps anything, its place
in `tools/feature-checks/switches.mjs` and a file of checks beside it.

## Grounds and light (back plane)

- Near-black grounds (`--ink-0` to `--ink-2`). Each section is lit by ONE key light in platinum: a radial pool placed
  with `--lx` / `--ly`, a raking beam, a deep vignette and fine grain.
- `.band` is a section; `.band--void` (calm black), `.band--lit` (one pool), `.band--beam` (a beam across), `.band--rose`
  (a pink counter-light for rewards), `.band--sun` (the one platinum "lights on" band per page, black text).
- Backdrops (photos, generated stills, video) sit in `.band__clip`, so protruding art can cross a band's edge while
  backdrops stay clipped. Light never sits under body text.

## Glass (mid plane)

- `.glass` is a smoked pane (blur + saturation) over something varied: a light pool, a photo, video.
- `.glass--lit`: the top-left edge catches the key light (a gradient hairline drawn as a border).
- `.glass--sun` (offers) and `.glass--rose` (rewards) are tinted panes; `.glass--strong` carries body text;
  `.glass--lift` lifts on hover while a light sheen sweeps across it.
- The header frosts on its own pseudo-element, so the mega menus can blur what is behind them.
- Phones (720 px and below): panes become opaque smoked fills without a live blur, which is costly on phone graphics
  chips; the lit edges and tints stay. The header bar, the age gate and the home hero's promo pane keep their blur.

## Depth (front plane)

- Cut-out product art (`.cut`) carries a drop shadow and a platinum rim light from the key-light side.
- Generated still lifes shot on black blend into the grounds with `.screen`.
- `.protrude` objects cross section seams; at most one or two per screen, smaller on phones, never sideways overflow.
- Scroll parallax (`[data-depth]`), pointer tilt (`[data-tilt]`) and a key light that follows the pointer
  (`[data-spot]`) add depth on desktop.

## Type

- NATS, always uppercase, set big and tight for display (`.display`, `.display--mega` once per page); one accent per
  heading at most (`.accent` platinum, `.accent--rose`, or an outlined word `.outline`).
- Poppins for UI: kickers in spaced caps (`.kicker`, no leading tick), buttons, nav, prices.
- Montserrat for body copy at 16 px, line height 1.65; `.lede` for intros, `.prose` for long text.

## Components

Buttons (`.btn--sun` platinum with black text, `.btn--glass`, `.btn--ghost`, a light sweep on hover), `.link-arrow`,
`.chip`, the product card `.pcard` (cut-out, NATS name, NATS platinum price, a round "+" button), `.stat`, `.faq`
(details / summary), `.crumbs`, `.demo-form`. Every preview form is a demo: it never posts anywhere and says so.

## The menu

The layout is the Blaze online store's; the look is this system. Templates `src/theme/menu.mjs` and `shop.mjs`, styles
`src/styles/menu.css` (prefix `m-`), behaviour `src/scripts/menu.js`, products `src/content/menu.json`.

- **Order on the menu page:** pick-up bar (High Grade is a storefront and does not deliver: the bar says where and when
  an order is picked up, nothing to choose), announcement, offers banner (never moves by itself), category tiles,
  Sort + Filter, "Recommended", one sideways row per category (the first-customer offer stands between the first two),
  brands. Category pages swap the tiles for pills and the rows for a grid. Filter opens from the left, the cart from the
  right, search from the top.
- **Colour has one job each:** platinum fills what is chosen and what adds to the cart; ember is for "% off" only; rose
  marks counts and savings. Sativa, indica and hybrid are told apart by shape (sun, moon, half and half), not by colour.
- **Cards** are flat, with no blur and no reveal animation, so a long list stays quick: deal and type on top, pack on one
  shared base line, THC / CBD, brand, name, size, price, round cart button.
- **Phones:** two cards to a row; Sort and Filter float above the bottom edge while the list is on screen; on a product page
  the quantity and "Add to cart" stay at the bottom until their own place is reached.
- **Sort and filters are in the address** (`/shop/?type=sativa&order=price`), so a list can be shared.
- **Without JavaScript** every product, price and link is still there; the controls that need a script are not shown.
- **Prices are checked by the build:** the two mockup products take theirs from `site.json`, the deals are applied to all,
  and a product with a missing picture, brand or price stops the build.

## Motion

Scroll reveals (fade-up with the light coming on, staggered), parallax, tilt, the pointer-follow key light, a seamless
marquee (pauses on hover and focus), mega menus with hover intent, a continuous fast light sweep across the footer
wordmark, HIGH GRADE set on one line (a band crosses it every 2 s; paused while off screen). The week's deals stand still;
only in the view that shows one day at a time do the days move on (one every 7 s, with a pause button, until the visitor
takes over), and with the deals switched off the hero's promo strip rotates instead. All of it stops under
`prefers-reduced-motion: reduce` and with "Stop motion" in the accessibility panel, and every revealed element is visible
without JavaScript.

## Accessibility

One `<h1>` per page, landmarks, real links and buttons, a visible platinum focus ring, alt text, text contrast of at
least 4.5:1 (hero text sits straight on a dark ground with a local scrim, not on a glass box), 44 px tap targets on
phones, no visible text under 13 px. Navigation: every destination is reachable from the desktop bar from 1024 px up
(mega menus with image cards); below 1024 px a drawer with a focus loop, closed with Esc. The 21+ question is asked
once and the answer is kept for a week; it never blocks the page without JavaScript.

The accessibility panel adds to that, for whoever wants it: text at 112.5% or 125%, higher contrast (full black and white,
solid panes), a line under every link, no motion. The choices are kept in the browser and are there at the first paint of
every page. At the largest text no page scrolls sideways and no button loses its words, down to a 320 px phone.

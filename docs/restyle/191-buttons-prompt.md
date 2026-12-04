# Task: rebuild the button component from mockup 191 and move the app onto it

Rebuild `components/ui/button.tsx` to match mockup 191 exactly, move every
button in the app onto it, and make it impossible to drift back.
Do not approximate.

Mockup: `docs/restyle/mockups/191-buttons.html`
(also at `public/_mock/191.html` for the browser; never commit `public/_mock`)

## 1. The component

- Variants, exactly these eight: `primary`, `onInk`, `quietOnInk`, `paper`,
  `ink`, `outline`, `quiet`, `danger`. Sizes: `sm`, `md` (default), `lg`,
  `icon-sm`, `icon`. A `block` prop for full width.
- Take every value from the mockup's inline styles: fill, text colour, border
  width and colour, min-height, side padding, gap, font family, weight, size,
  letter spacing, radius, and the hover, focus, pressed, busy and disabled
  values. Use arbitrary values where no token matches. Do not round to the
  nearest Tailwind step.
- Remove the stock variants and sizes: `default`, `outline` (the old grey one),
  `secondary`, `ghost`, `destructive`, `link`, `submit`, `xs`, the old `sm` and
  `lg`, `icon-xs`, `icon-lg`. Remove the names so TypeScript rejects them.
  `submit` becomes `variant="ink" size="lg" block`. There is no default
  variant: every Button must name one.
- Add a `busy` prop: spinner before the words, `aria-busy`, cannot be pressed
  again, width does not change.
- A link that looks like a button uses the same component (render it as a
  Next Link). No separate hand-styled pill links.
- `AlertAction` keeps its own colours per message kind, but must match size
  `sm` from the mockup. Tell me if it doesn't.

## 2. Move everything onto it

- There are about 290 `<Button>` uses (about 207 with no variant, 60 old
  outline, 17 ghost, 4 destructive) and about 79 `<a>`, `<Link>` or `<button>`
  elements hand-styled as pills.
- Choose the variant by the surface the button sits on and its job, using the
  mockup's rules: one `primary` per screen on ink; `ink` on cream, lime or a
  place's colour; `outline` / `onInk` for the second choice; `quiet` /
  `quietOnInk` for a way out; `danger` only on the step that deletes.
- Remove className overrides for colour, height, padding, font, border and
  radius from every Button. Layout classes (margin, width in a grid) may stay.
- Do not change any wording, routes or behaviour.
- Leave the admin pages out if there is uncommitted admin work in progress
  (mockups 188 to 190). Tell me if you skipped them.

## 3. Stop it drifting back

- Add a unit test, modelled on the one that guards Alert, that fails the
  build if: a Button has a colour, height, padding, font, border or radius
  class in its className; or an `<a>`, `<Link>` or `<button>` under `app/` or
  `components/` is hand-styled as a pill (rounded-full with a background or a
  2px border and a height). Keep a short, commented allow-list for real
  exceptions (tabs, chips, switches, the nav) and show it to me.
- Add a "Buttons" section to `CLAUDE.md`, next to the Messages one: every
  button and button-like link is `components/ui/button.tsx`; pick the variant
  by surface and job as in mockup 191; never style one by hand; never add a
  variant without a mockup; nothing under 44px; say which variant you chose
  and why in your summary.
- Add the same rules, with the variant table, to `docs/restyle/DESIGN.md`
  under a "Buttons" heading. The mockup row is already in the table.

## How to work

1. Plan first, then stop. Show me: the new variant and size API, how links
   will use it, a table of old variant to new variant with counts by area
   (marketing, dashboard, customer area, account, admin, setup), the pages
   where the choice is not obvious, the test's rules and allow-list, and
   anything in the mockup you can't match and why. Wait for my go-ahead.
2. Build the component first. Render every variant, size and state on a
   scratch page beside `public/_mock/191.html` at 1280px, screenshot both, and
   compare computed styles, not by eye. List every difference with the mockup
   value and the built value. Fix them or tell me why not. Delete the scratch
   page.
3. Then migrate one area at a time. After each area, screenshot three of its
   busiest pages at 1280px and 390px and tell me what changed.
4. Run the unit tests, type check and e2e tests. Do not commit until I say so.
5. Delete this file when the work is finished and committed.

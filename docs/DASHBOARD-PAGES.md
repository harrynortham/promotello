# Building a dashboard page from a mockup

Every dashboard page rebuilt so far has gone wrong in one of the same
few ways. This is the order that stops it happening again, and the two
checks that are not optional.

## 1. Read the mockup's CSS, not the mockup

Open the file and take the values out of it. Font sizes, weights, line
heights, letter spacing, colours, padding, gaps, radii, borders,
widths. Do not work from a screenshot, a summary, or a memory of what
it looked like.

The home page was built by eye from the copy and was nowhere near:
paper cards drawn as dark ones, a lime tag turned two degrees drawn as
a bordered pill, a headline four sizes small. The second attempt
parsed the stylesheet and matched it.

A parser that silently drops a property is worse than no parser. Mine
was dropping `text-transform`, so ten uppercase labels came out in
sentence case and nothing in the extracted source said otherwise.
**Check your checker can see** before trusting a clean result.

Watch for `box-sizing`. A mockup's inner cards are often `content-box`,
so their padding sits *outside* the flex basis; everything here is
`border-box`, where the basis has to carry it. On How it works that
was 380 becoming 436 and 210 becoming 250. One of them changed
nothing at desktop width and changed where four cards wrapped between
876px and 1036px.

## 2. Use a token only where it equals the mockup's value

Close is not equal. If the mockup says 26px and the token is 24px, use
26px and say so in the write-up.

## 3. Put the page on the dark shell

`components/dashboard-surface.tsx` holds `darkPages`. A page not in it
renders on the paper surface, which means a dark page built without
adding it will look wrong in a way that has nothing to do with the
page. Add the pattern in the same commit.

## 4. Give it a skeleton that is its own shape

A page whose fallback does not match it does not fade in, it
rearranges. Three were wrong at once before anybody noticed:

- `Skeleton`'s `bg-muted` is a **light-theme token**. On `#151412` it
  is a pale slab. Dark pages tint from the paper instead:
  `bg-brand-paper/10`, or `/15` for the one block that should read as
  heavier. **It is wrong on the cream pages too** -- a cold near-white
  on `#F4F0E6`. The customer area and a place's page tint from the ink:
  `bg-brand-ink/10`. **11 Dec 2026:** all four customer pages and the
  place page were drawing it.
- **Which surface a dashboard page is on is a list, not a guess.**
  `components/dashboard-surface.tsx` holds it. `FormPageLoading` takes
  a `dark` flag because two of its six routes are ink (the stamp
  card's) and four are the paper card (Description, Logo, Address,
  Hours); darkening all six put ink panels on cream pages.
- The counts must match. Today drew four stat tiles where the page has
  three; Offers drew a two-column grid where the page lists one
  column.
- The containers must be the page's own class strings, not numbers
  copied across. `flex-[3_1_460px]`, `gap-6`, `px-2` — the same
  strings, so the two cannot drift.

Include whatever is always in the same place, such as the page's one
button. Leaving it out moves the heading when the page lands.

**And check the layout skeleton too.** `BusinessLayoutLoading` covers
the whole screen before any page fallback shows. It was still drawing
a centred `max-w-7xl` column with a row of pills long after the rail
replaced it, so every dashboard page opened centred and jumped 256px
right. A page skeleton is only half the answer.

To see a fallback at all, throttle: Playwright with
`Network.emulateNetworkConditions` and `waitUntil: "commit"` holds it
on screen long enough to measure. Locally these pages load too fast to
screenshot.

## 5. Put a header button on the baseline, not beside the heading

A page whose header carries one button -- "Drop an offer",
"Download as a spreadsheet" -- aligns it with the **bottom of the
line under the heading**, not the top of the heading:

```tsx
<header className="flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0">
        <h1 ...>Offers</h1>
        <p ...>One good offer beats five nobody remembers.</p>
    </div>

    <Button ...>Drop an offer</Button>
</header>
```

`items-end`, not `items-start`. The heading and its line are one
block; the button is a second block beside it, and the two settle on
the same baseline. With `items-start` the button floats up level
with the top of a 48px heading and reads as though it belongs to the
rail rather than the page.

It stays `flex-wrap`, so on a phone the button drops under the line
rather than squeezing it.

Offers and Home were built the other way and were changed to match;
Customers and Used and stamped were already right. A probe is the
quickest check: the button's `getBoundingClientRect().bottom` should
equal the paragraph's, to the pixel.

## 6. Prove it with a probe, not an eye

Render the mockup and the built page at the same width and compare
computed styles for every element carrying text: font size, weight,
line height, letter spacing, colour, background, text-transform,
padding, radius, width, height.

How it works started at 93 differences and ended at two, both
`border-radius: 50%` against `rounded-full` on a square. The two that
mattered were the `box-sizing` ones above, and neither would have
survived a screenshot comparison because neither was visible at the
width a screenshot is taken.

Serve the mockup from `public/` to compare it in a browser, and delete
it afterwards.

Known false positives, worth filtering rather than chasing:

- `rounded-full` computes to a huge px value, not `999px`.
- Where the mockup sets no `line-height`, the rendered height is the
  real test.
- Text keyed by content collides between the mockup's own header and
  the page's shared one. Probe the content root, not `body` — and
  remember the mockup's header sits one level deeper than it looks.

## 7. Then the widths

375, 768 and 1440. No horizontal scroll, nothing past the edge.

## 8. Say what still differs, and why

Finish with the list. "The list is empty" is an acceptable answer only
when it is true; the honest list is usually the shared header, the
mockup's own placeholders, and anything the code contradicts.

## The rules that outrank the drawing

- A price, limit or plan claim comes from `lib/billing.ts` or
  `lib/plan-features.ts`. If the mockup writes a number, it is wrong
  the moment the number moves. Say so and use the code.
- `docs/VOICE.md` outranks the drawing. Mockup 126 says "No new till",
  which the voice rule bans. Flag it rather than shipping it quietly —
  or rather than changing it quietly.
- A placeholder in square brackets is a decision, not content. Make
  it, and say which way.

import { Skeleton } from "@/components/ui/skeleton";

// The waiting shapes for the business dashboard.
//
// A skeleton is a promise about what is coming, so each of these is laid
// out from the page it stands in for: the same header, the same grid,
// the same number of columns. One that guesses is worse than none —
// the page jumps when the real thing arrives, and a jump reads as a bug.
//
// Kept together, and apart from the pages, because the edit screens show
// the same one twice: the page waits for the server, then the form waits
// for what it loads itself, and a visitor shouldn't be able to tell
// those two waits apart.

// Eyebrow, title, the line under it, and whatever sits opposite. Every
// dashboard page opens this way, some behind a back link.
function PageHeading({
    back = false,
    eyebrow = true,
    action = true,
}: {
    back?: boolean;
    eyebrow?: boolean;
    action?: boolean;
}) {
    return (
        <>
            {back && <Skeleton className="h-9 w-24 rounded-lg" />}

            <div
                className={`flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between ${back ? "mt-8" : ""}`}
            >
                <div className="w-full">
                    {eyebrow && <Skeleton className="h-5 w-24 rounded-lg" />}
                    <Skeleton className={`${eyebrow ? "mt-3 " : ""}h-10 w-72 max-w-full rounded-lg`} />
                    <Skeleton className="mt-4 h-5 w-[32rem] max-w-full rounded-lg" />
                </div>

                {action && <Skeleton className="h-9 w-32 shrink-0 rounded-lg" />}
            </div>
        </>
    );
}

// A card of fields: a heading, rows of label-and-box, then the button
// that saves them.
function FieldsCard({ fields = 4, heading = true }: { fields?: number; heading?: boolean }) {
    return (
        <div className="rounded-xl border border-brand-ink/10 bg-white p-6 sm:p-8">
            {heading && <Skeleton className="h-6 w-48 rounded-lg" />}

            <div className={`space-y-5 ${heading ? "mt-6" : ""}`}>
                {Array.from({ length: fields }, (_, field) => (
                    <div key={field} className="space-y-2">
                        <Skeleton className="h-4 w-28 rounded-lg" />
                        <Skeleton className="h-12 w-full rounded-lg" />
                    </div>
                ))}
            </div>

            <Skeleton className="mt-8 h-12 w-40 rounded-lg" />
        </div>
    );
}

// One screen, one form: the profile's own pages, and the pages that make
// a QR code or a stamp card.
export function FormPageLoading({
    back = false,
    eyebrow = true,
    fields = 4,
}: {
    back?: boolean;
    eyebrow?: boolean;
    fields?: number;
}) {
    return (
        <div className="text-brand-ink">
            <div>
                <PageHeading back={back} eyebrow={eyebrow} action={false} />

                <div className="mt-10">
                    <FieldsCard fields={fields} heading={false} />
                </div>
            </div>
        </div>
    );
}

// A header and a stack of wide cards: the automations, the events, the
// settings.
export function CardStackLoading({
    cards = 3,
    eyebrow = true,
    action = true,
}: {
    cards?: number;
    eyebrow?: boolean;
    action?: boolean;
}) {
    return (
        <div className="text-brand-ink">
            <div>
                <PageHeading eyebrow={eyebrow} action={action} />

                <div className="mt-10 space-y-5">
                    {Array.from({ length: cards }, (_, card) => (
                        <div
                            key={card}
                            className="rounded-xl border border-brand-ink/10 bg-white p-6 sm:p-8"
                        >
                            <Skeleton className="h-6 w-56 max-w-full rounded-lg" />
                            <Skeleton className="mt-3 h-4 w-full max-w-lg rounded-lg" />
                            <Skeleton className="mt-6 h-12 w-full rounded-lg" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// A header, the tile that makes another one, then what there is: the QR
// posters, laid out like the offers.
export function CardGridLoading({ cards = 2 }: { cards?: number }) {
    return (
        <div className="text-brand-ink">
            <div>
                <PageHeading />

                <div className="mt-10 grid gap-5 md:grid-cols-2">
                    <div className="flex h-full min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-brand-ink/20 bg-white p-8">
                        <Skeleton className="size-10 rounded-full" />
                        <Skeleton className="mt-4 h-6 w-40 rounded-lg" />
                        <Skeleton className="mt-3 h-4 w-56 max-w-full rounded-lg" />
                        <Skeleton className="mt-5 h-11 w-36 rounded-lg" />
                    </div>

                    {Array.from({ length: cards }, (_, card) => (
                        <div
                            key={card}
                            className="rounded-xl border border-brand-ink/10 bg-white p-6"
                        >
                            <div className="flex gap-4">
                                <Skeleton className="size-24 shrink-0 rounded-lg" />

                                <div className="w-full space-y-2">
                                    <Skeleton className="h-5 w-32 rounded-lg" />
                                    <Skeleton className="h-4 w-full rounded-lg" />
                                    <Skeleton className="h-4 w-24 rounded-lg" />
                                </div>
                            </div>

                            <div className="mt-6 grid grid-cols-3 gap-3">
                                {[1, 2, 3].map((stat) => (
                                    <Skeleton key={stat} className="h-12 rounded-lg" />
                                ))}
                            </div>

                            <div className="mt-6 flex gap-3">
                                <Skeleton className="h-9 w-28 rounded-lg" />
                                <Skeleton className="h-9 w-24 rounded-lg" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// A form with the thing it makes beside it: the stamp card.
export function FormAndPreviewLoading() {
    return (
        <div className="text-brand-ink">
            <div>
                <PageHeading />

                <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
                    <FieldsCard fields={4} />

                    <aside>
                        <Skeleton className="h-4 w-44 rounded-lg" />
                        <Skeleton className="mt-3 h-64 w-full rounded-2xl" />
                        <Skeleton className="mt-3 h-4 w-full rounded-lg" />
                    </aside>
                </div>
            </div>
        </div>
    );
}


// The list: the tile that makes another offer, then the offers.
// Offers, while it is arriving.
//
// The old one was drawn for the light page this used to be: brand-ink
// text, PageHeading, and an xl:grid-cols-2 holding a dashed "no
// offers yet" box beside one card. The page is on the dark shell now
// (dashboard-surface's darkPages) and lists its offers down one
// column, so what loaded replaced a pale two-column grid with a dark
// single one.
//
// The boxes are the measured ones: a 40px heading over a 28px line,
// the 52px pill on the right, the Show row of four filters at 46px,
// and offer cards at 346px in the same flex-[3_1_460px] column with
// the same gap-x-8 beside the aside, so nothing moves sideways.
//
// Two cards, because a business with none gets the empty state
// instead and never sees this, and a business with one sees a card
// appear where a card already was.
export function OffersLoading() {
    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <Skeleton className="h-10 w-40 rounded-xl bg-brand-paper/10" />
                    <Skeleton className="mt-2 h-7 w-80 max-w-full rounded-lg bg-brand-paper/10" />
                </div>

                <Skeleton className="h-[52px] w-44 shrink-0 rounded-full bg-brand-paper/10" />
            </header>

            <div className="mt-8 flex flex-wrap items-start gap-x-8 gap-y-8">
                <div className="min-w-0 flex-[3_1_460px]">
                    {/* Show, and the four groups it switches between.
                        The widths are the words': Live, Coming up,
                        Ended, Drafts, each with its count. */}
                    <div className="flex flex-wrap items-center gap-2">
                        <Skeleton className="h-5 w-11 rounded-md bg-brand-paper/10" />

                        {[94, 143, 111, 109].map((width) => (
                            <Skeleton
                                key={width}
                                className="h-[46px] rounded-full bg-brand-paper/10"
                                style={{ width }}
                            />
                        ))}
                    </div>

                    <div className="mt-6 flex flex-col gap-5">
                        {[0, 1].map((card) => (
                            <Skeleton
                                key={card}
                                className="h-[346px] w-full rounded-3xl bg-brand-paper/15"
                            />
                        ))}
                    </div>
                </div>

                {/* The aside is empty on Pro with nothing to say, and
                    holds a card or two otherwise. It keeps its width
                    either way, which is why it is here at all. */}
                <aside className="min-w-0 flex-[1_1_260px]" />
            </div>
        </div>
    );
}

// The fields, as a card of rows. Used by both forms, which ask for the
// same things in the same order.
// The offer editor, as it is now.
//
// All three of these were the old page: one white card with a photo
// row, category beside type, and a "when can it be used" radio grid --
// on a page that has been three dark sections since the rebuild from
// mockup 57. A fallback that does not match does not fade in, it
// rearranges (docs/DASHBOARD-PAGES.md).
//
// The containers are the page's own class strings rather than numbers
// copied across, so the two cannot drift: Section is
// `flex flex-col gap-[18px] rounded-3xl bg-[#24221F] p-[26px]` in
// components/offer-editor-fields.tsx, and the columns are the shell's.
//
// Skeleton's own bg-muted is a light-theme token and reads as a pale
// slab on ink, which is what made these white. Every block here tints
// from the paper instead.

const BLOCK = "bg-brand-paper/10";
const HEAVY = "bg-brand-paper/15";

// One of the editor's dark panels, with its heading.
function OfferSectionSkeleton({
    titleWidth,
    children,
}: {
    titleWidth: string;
    children: React.ReactNode;
}) {
    return (
        <section className="flex flex-col gap-[18px] rounded-3xl bg-[#24221F] p-[26px]">
            {/* The h2 is text-[22px], so the block that stands in for
                it is the height of that line rather than a guess. */}
            <Skeleton className={`h-7 ${titleWidth} rounded-lg ${HEAVY}`} />
            {children}
        </section>
    );
}

// A label and its control, which is what nearly every row in the
// editor is.
function FieldSkeleton({ label = "w-24", control = "h-12" }: { label?: string; control?: string }) {
    return (
        <div className="flex flex-col gap-2">
            <Skeleton className={`h-4 ${label} rounded-lg ${BLOCK}`} />
            <Skeleton className={`${control} w-full rounded-[14px] ${BLOCK}`} />
        </div>
    );
}

// The three sections the editor draws: The offer, When it works,
// Limits. Three, because the counts have to match.
function OfferFormSkeleton() {
    return (
        <>
            <OfferSectionSkeleton titleWidth="w-28">
                {/* The seven type pills, then the fields that follow
                    whichever is chosen. */}
                <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5, 6, 7].map((pill) => (
                        <Skeleton key={pill} className={`h-11 w-28 rounded-full ${BLOCK}`} />
                    ))}
                </div>

                <FieldSkeleton label="w-20" />
                <FieldSkeleton label="w-32" />

                {/* The photo picker: its label, the empty tile and the
                    line under it. */}
                <div className="flex flex-col gap-2">
                    <Skeleton className={`h-4 w-20 rounded-lg ${BLOCK}`} />
                    <Skeleton className={`aspect-[16/10] w-full rounded-2xl ${BLOCK}`} />
                    <Skeleton className={`h-3 w-64 max-w-full rounded-lg ${BLOCK}`} />
                </div>

                <FieldSkeleton label="w-24" control="h-[92px]" />
            </OfferSectionSkeleton>

            <OfferSectionSkeleton titleWidth="w-36">
                {/* Seven day pills, then the two times beside each
                    other, then who it is for. */}
                <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                        <Skeleton key={day} className={`h-11 w-16 rounded-full ${BLOCK}`} />
                    ))}
                </div>

                <div className="flex flex-wrap gap-4">
                    <div className="min-w-0 flex-[1_1_140px]">
                        <FieldSkeleton label="w-16" />
                    </div>
                    <div className="min-w-0 flex-[1_1_140px]">
                        <FieldSkeleton label="w-16" />
                    </div>
                </div>

                <FieldSkeleton label="w-28" />
            </OfferSectionSkeleton>

            <OfferSectionSkeleton titleWidth="w-20">
                <FieldSkeleton label="w-32" />
                <FieldSkeleton label="w-28" />
            </OfferSectionSkeleton>
        </>
    );
}

// The shell both offer pages share: the heading, the form column and
// the preview beside it.
function OfferEditorSkeleton({ intro }: { intro: string }) {
    return (
        <div className="text-brand-paper">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1.5">
                    {/* The back link, which is always there, so the
                        heading does not move when the page lands. */}
                    <Skeleton className={`h-11 w-24 rounded-lg ${BLOCK}`} />
                    <Skeleton className={`h-12 w-72 max-w-full rounded-lg ${HEAVY}`} />
                    <Skeleton className={`mt-2 h-6 ${intro} max-w-full rounded-lg ${BLOCK}`} />
                </div>
            </header>

            <div className="mt-7 flex flex-wrap items-start gap-7">
                <div className="flex min-w-0 flex-[3_1_420px] flex-col gap-4">
                    <OfferFormSkeleton />

                    {/* The two buttons, where they sit. */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <Skeleton className={`h-11 w-32 rounded-full ${BLOCK}`} />
                        <Skeleton className={`h-11 w-28 rounded-full ${HEAVY}`} />
                    </div>
                </div>

                {/* The ticket the customer will see, which is cream on
                    this dark page -- so its blocks tint from the ink
                    instead, or they would vanish into it. */}
                <div className="flex min-w-0 flex-[2_1_320px] flex-col gap-4 lg:sticky lg:top-5">
                    <Skeleton className={`h-4 w-40 rounded-lg ${BLOCK}`} />

                    <div className="flex flex-col gap-3 rounded-[28px] bg-brand-paper p-4">
                        <Skeleton className="h-44 w-full rounded-[18px] bg-brand-ink/10" />
                        <Skeleton className="h-4 w-32 rounded-lg bg-brand-ink/10" />
                        <Skeleton className="h-4 w-48 max-w-full rounded-lg bg-brand-ink/10" />
                    </div>
                </div>
            </div>
        </div>
    );
}

// Creating one.
export function NewOfferLoading() {
    return <OfferEditorSkeleton intro="w-80" />;
}

// Editing one. The same shell; its intro line is shorter.
export function EditOfferLoading() {
    return <OfferEditorSkeleton intro="w-64" />;
}

// The business's own details: a card of tabbed fields, and the card the
// directory shows beside it.
// The shape mockups 60 and 150 draw, not the one the page used to
// have: panels on the shell with no paper card, a heading at 48, and
// the setup column beside them. docs/DASHBOARD-PAGES.md -- a
// skeleton that is a different page is a flash of the wrong layout.
export function BusinessProfileLoading() {
    return (
        <div className="text-[#F4F0E6]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="w-full">
                    <Skeleton className="h-11 w-[22rem] max-w-full rounded-2xl lg:h-[52px]" />
                    <Skeleton className="mt-3 h-5 w-[30rem] max-w-full rounded-lg" />
                </div>
                <Skeleton className="h-[52px] w-44 shrink-0 rounded-full" />
            </div>

            <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
                <div className="flex flex-col gap-4">
                    {/* The basics, Your link, Your colour, Where to
                        find you, Ways to reach you, Social media, and
                        the three kept elsewhere. Seven panels, deepest
                        first, which is the order they come in. */}
                    {[220, 150, 150, 260, 320, 260, 240].map((height, index) => (
                        <div
                            key={index}
                            className="rounded-[24px] bg-[#24221F] p-6"
                            style={{ minHeight: height }}
                        >
                            <Skeleton className="h-7 w-48 rounded-lg" />

                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <Skeleton className="h-[52px] rounded-[14px]" />
                                <Skeleton className="h-[52px] rounded-[14px]" />
                            </div>
                        </div>
                    ))}
                </div>

                <div className="hidden flex-col gap-3 lg:flex">
                    <Skeleton className="h-4 w-24 rounded" />

                    <div className="rounded-[24px] bg-[#24221F] p-6">
                        <Skeleton className="h-7 w-56 rounded-lg" />

                        <div className="mt-4 flex flex-col gap-2.5">
                            {Array.from({ length: 8 }, (_, index) => (
                                <Skeleton key={index} className="h-5 w-full rounded" />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// The three pages rebuilt to the dark shell -- team, billing and
// settings (docs/restyle/mockups/72, 73, 74) -- share a shape: a
// title, a line under it, a column of cards, and a narrower column
// beside them. So they share a skeleton.
//
// Skeleton's own bg-muted is a light-theme grey and shows as a pale
// block on #151412, so the pieces are tinted from the paper instead:
// the same colour the cards use, at the weight a thing that is not
// there yet should have.
export function DarkPageLoading({
    cards = 3,
    side = 2,
    wide = false,
}: {
    // How many cards down the main column.
    cards?: number;
    // And down the side one. Zero leaves it out.
    side?: number;
    // Billing's first card is the current plan, which is taller and
    // paler than the rest.
    wide?: boolean;
}) {
    return (
        <div>
            <Skeleton className="h-10 w-48 rounded-xl bg-brand-paper/10" />
            <Skeleton className="mt-3 h-5 w-80 max-w-full rounded-lg bg-brand-paper/10" />

            <div className="mt-8 flex flex-wrap items-start gap-6">
                <div className="flex min-w-0 flex-[3_1_460px] flex-col gap-6">
                    {wide && (
                        <Skeleton className="h-36 w-full rounded-[24px] bg-brand-paper/15" />
                    )}

                    {Array.from({ length: cards }).map((_, index) => (
                        <Skeleton
                            key={index}
                            className="h-44 w-full rounded-[24px] bg-brand-paper/10"
                        />
                    ))}
                </div>

                {side > 0 && (
                    <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-4">
                        {Array.from({ length: side }).map((_, index) => (
                            <Skeleton
                                key={index}
                                className="h-40 w-full rounded-[24px] bg-brand-paper/10"
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// Photos, while it is arriving (docs/restyle/mockups/71).
//
// The shapes are the page's own: the back link over a 48px heading
// over its line, "View my page" at 52px on the right, then the drop
// zone and the grid in flex-[3_1_440px] beside the two side cards in
// flex-[2_1_320px], with the same gap-6. Six tiles, because the grid
// is auto-fill at 130px and six is what a full Free plan holds.
export function PhotosLoading() {
    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                    <Skeleton className="h-11 w-24 rounded-lg bg-brand-paper/10" />
                    <Skeleton className="h-12 w-40 rounded-xl bg-brand-paper/10" />
                    <Skeleton className="h-6 w-72 max-w-full rounded-lg bg-brand-paper/10" />
                </div>

                <Skeleton className="h-[52px] w-40 rounded-full bg-brand-paper/10" />
            </header>

            <div className="flex flex-wrap items-start gap-6">
                <div className="flex min-w-0 flex-[3_1_440px] flex-col gap-4">
                    <div className="flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]">
                        <Skeleton className="h-7 w-32 rounded-lg bg-brand-paper/10" />
                        <Skeleton className="h-[164px] w-full rounded-[22px] bg-brand-paper/10" />
                        <Skeleton className="h-4 w-48 rounded bg-brand-paper/10" />
                    </div>

                    <div className="flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]">
                        <Skeleton className="h-7 w-36 rounded-lg bg-brand-paper/10" />
                        <Skeleton className="h-10 w-full max-w-md rounded-lg bg-brand-paper/10" />

                        <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
                            {[0, 1, 2, 3, 4, 5].map((tile) => (
                                <Skeleton
                                    key={tile}
                                    className="aspect-square rounded-[16px] bg-brand-paper/15"
                                />
                            ))}
                        </div>
                    </div>
                </div>

                <div className="flex min-w-0 flex-[2_1_320px] flex-col gap-4">
                    {[224, 150].map((height) => (
                        <Skeleton
                            key={height}
                            className="w-full rounded-[24px] bg-brand-paper/10"
                            style={{ height }}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

// The QR posters section, mockups 99 to 104. Each of these is laid out
// from the screen it stands in for, so nothing jumps when the real
// thing arrives.

// Mockup 99: the heading, the button opposite, and one card per poster
// inside the one panel.
export function PostersLoading({ posters = 3 }: { posters?: number }) {
    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                    <Skeleton className="h-12 w-56 rounded-xl bg-brand-paper/10" />
                    <Skeleton className="h-6 w-[22rem] max-w-full rounded-lg bg-brand-paper/10" />
                </div>
                <Skeleton className="h-[52px] w-36 rounded-full bg-brand-paper/10" />
            </div>

            <div className="flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]">
                <Skeleton className="h-7 w-40 rounded-lg bg-brand-paper/10" />

                {Array.from({ length: posters }, (_, index) => (
                    <div
                        key={index}
                        className="flex flex-col gap-3 border-t border-[#3A3731] py-[18px]"
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <Skeleton className="h-[81px] w-[57px] flex-none rounded-[8px] bg-brand-paper/10" />

                            <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-[3px]">
                                <Skeleton className="h-6 w-44 rounded-lg bg-brand-paper/10" />
                                <Skeleton className="h-5 w-32 rounded-lg bg-brand-paper/10" />
                                <Skeleton className="h-5 w-64 max-w-full rounded-lg bg-brand-paper/10" />
                            </div>

                            <div className="flex flex-col items-end gap-1">
                                <Skeleton className="h-8 w-12 rounded-lg bg-brand-paper/10" />
                                <Skeleton className="h-4 w-24 rounded bg-brand-paper/10" />
                                <Skeleton className="h-4 w-16 rounded bg-brand-paper/10" />
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {[108, 164, 132, 110].map((width) => (
                                <Skeleton
                                    key={width}
                                    className="h-11 rounded-full bg-brand-paper/10"
                                    style={{ width }}
                                />
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

// Mockups 100 and 101: the back link, the step bar, the heading, and
// then either the list of targets or the fields beside the sheet.
export function NewPosterLoading() {
    return (
        <div className="flex max-w-[1100px] flex-col gap-6 text-brand-paper">
            <Skeleton className="h-11 w-28 rounded-lg bg-brand-paper/10" />

            <div className="flex flex-wrap gap-2">
                {[150, 148, 108].map((width) => (
                    <Skeleton
                        key={width}
                        className="h-10 rounded-full bg-brand-paper/10"
                        style={{ width }}
                    />
                ))}
            </div>

            <div className="flex flex-col gap-1.5">
                <Skeleton className="h-10 w-[26rem] max-w-full rounded-xl bg-brand-paper/10" />
                <Skeleton className="h-6 w-[32rem] max-w-full rounded-lg bg-brand-paper/10" />
            </div>

            <div className="flex flex-col gap-3">
                {Array.from({ length: 5 }, (_, index) => (
                    <div
                        key={index}
                        className="flex items-center gap-3.5 rounded-[20px] border-[3px] border-transparent bg-[#24221F] p-4"
                    >
                        <Skeleton className="size-6 flex-none rounded-full bg-brand-paper/10" />
                        <div className="flex min-w-0 flex-col gap-1">
                            <Skeleton className="h-6 w-40 rounded-lg bg-brand-paper/10" />
                            <Skeleton className="h-5 w-72 max-w-full rounded-lg bg-brand-paper/10" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

// Mockups 103 and 104, and the print step: one column of prose and a
// pair of buttons under a rule.
export function PosterActionLoading({ rows = 5 }: { rows?: number }) {
    return (
        <div className="flex max-w-[720px] flex-col gap-6 text-brand-paper">
            <Skeleton className="h-11 w-28 rounded-lg bg-brand-paper/10" />

            <div className="flex flex-col gap-1.5">
                <Skeleton className="h-10 w-[28rem] max-w-full rounded-xl bg-brand-paper/10" />
                <Skeleton className="h-6 w-[30rem] max-w-full rounded-lg bg-brand-paper/10" />
            </div>

            <div className="flex flex-col gap-2.5">
                {Array.from({ length: rows }, (_, index) => (
                    <Skeleton
                        key={index}
                        className="h-[76px] rounded-[20px] bg-[#24221F]"
                    />
                ))}
            </div>

            <div className="flex flex-wrap gap-3 border-t-2 border-[#3A3731] pt-6">
                <Skeleton className="h-[52px] w-28 rounded-full bg-brand-paper/10" />
                <Skeleton className="h-[52px] w-28 rounded-full bg-brand-paper/10" />
            </div>
        </div>
    );
}

// Your page: the heading with "View my page" beside it, then the two
// equal columns -- the panels on the left and the live preview on the
// right.
//
// It used to borrow FormPageLoading, which is a light-theme stack of
// form fields: a pale slab on #151412, one column where the page has
// two, and a row of inputs where the page has panels. The class
// strings below are the page's own, so the two cannot drift
// (docs/DASHBOARD-PAGES.md).
export function YourPageLoading() {
    // Your link, Cover photo, What's on it, Your own links, A notice.
    const panels = [179, 427, 760, 360, 287];

    return (
        <div className="text-[#F4F0E6]">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <Skeleton className="h-[50px] w-[260px] rounded-xl bg-brand-paper/10" />
                    <Skeleton className="mt-3 h-6 w-[560px] max-w-full rounded-lg bg-brand-paper/10" />
                </div>

                <Skeleton className="h-[52px] w-[171px] shrink-0 rounded-full bg-brand-paper/10" />
            </header>

            <div className="mt-6">
                <div className="flex flex-wrap items-start gap-x-8 gap-y-6">
                    <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
                        {panels.map((height) => (
                            <Skeleton
                                key={height}
                                style={{ height }}
                                className="w-full rounded-[24px] bg-brand-paper/10"
                            />
                        ))}
                    </div>

                    {/* The label above the preview, then the preview
                        itself: cream on ink, so it reads heavier. */}
                    <aside className="hidden min-w-0 flex-[1_1_380px] flex-col gap-3 lg:flex">
                        <Skeleton className="h-4 w-[106px] rounded bg-brand-paper/10" />
                        <Skeleton className="h-[900px] w-full rounded-[22px] bg-brand-paper/15" />
                    </aside>
                </div>
            </div>
        </div>
    );
}

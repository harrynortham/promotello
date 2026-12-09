import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { isValidElement } from "react"
import { cn } from "cn"

// Every button in Promotello, and every link that looks like one.
//
// Built from mockup 191 (docs/restyle/mockups/191-buttons.html), value for
// value rather than by eye: the fills, the border widths, the heights, the
// side padding, the gaps, the two faces, the letter spacing, and the six
// states. docs/restyle/DESIGN.md has the table of which variant goes on
// which surface, and a unit test fails the build if anybody styles a
// button by hand again.
//
// Nine variants, and the thing that picks one is the surface it sits on,
// not how important it feels:
//
//   on ink      primary · onInk · quietOnInk · chipOnInk · paper
//   on cream    ink · outline · quiet · danger
//   on lime, or a place's own colour   ink · outline · quiet
//
// There is no default variant. Every call site names one, because "the
// default button" was how 108 buttons ended up 32px tall in a design
// whose smallest is 44.

// What every size and variant shares.
//
// The radius is the mockup's literal 999px rather than rounded-full.
// Both draw the same semicircle on a pill this tall, but rounded-full
// computes to calc(infinity) and makes an exact diff impossible to read.
//
// leading-none lives in the sizes, not here: tailwind-merge treats
// text-[17px] as conflicting with leading-*, so a line height set before
// the font size is silently dropped. It was, and every button was
// 1.5-line tall until the computed styles were diffed.
const base = [
    "group/button inline-flex shrink-0 items-center justify-center box-border",
    "rounded-[999px] border-2 whitespace-nowrap select-none",
    // The mockup is static and says nothing about movement. A button that
    // snaps between two fills looks broken, so the colours ease and
    // nothing else does -- no size, no shadow, no transform.
    "transition-[background-color,border-color,opacity] duration-150 ease-out",
    // Keyboard focus is a 3px ring held 2px off the edge. Its colour is
    // the variant's, because a paper ring is invisible on cream and an
    // ink one is invisible on ink.
    //
    // outline-solid is not decoration: outline-none sets outline-style to
    // none, so without it the ring has a width and a colour and never
    // draws. It didn't, until the computed styles were diffed.
    "outline-none focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2",
    // Pressed sits the button down 1px. Mouse hover already supplies the
    // darker fill; the variants repeat it on :active so a press from the
    // keyboard or a touch looks the same as a press from a mouse.
    "active:translate-y-px",
    // Disabled fades rather than greys: one rule for eight variants, and
    // nothing to keep in step. Busy is deliberately not this -- a button
    // that is working is not a button that is unavailable, and the mockup
    // draws it at full strength.
    "disabled:pointer-events-none disabled:opacity-[0.45] data-busy:opacity-100",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
].join(" ")

const buttonVariants = cva(base, {
    variants: {
        variant: {
            // The one thing a screen is asking for. One per screen.
            primary: [
                "bg-brand-accent text-brand-ink border-brand-accent",
                "hover:bg-[#B6DE38] hover:border-[#B6DE38]",
                "active:bg-[#B6DE38] active:border-[#B6DE38]",
                "focus-visible:outline-brand-paper",
            ].join(" "),
            // The second choice beside it, on ink.
            onInk: [
                "bg-transparent text-brand-paper border-brand-paper/30",
                "hover:bg-brand-paper/10 hover:border-brand-paper/60",
                "active:bg-brand-paper/10 active:border-brand-paper/60",
                "focus-visible:outline-brand-paper",
            ].join(" "),
            // A way out, on ink: no border until you touch it.
            quietOnInk: [
                "bg-transparent text-brand-paper border-transparent",
                "hover:bg-brand-paper/10 active:bg-brand-paper/10",
                "focus-visible:outline-brand-paper",
            ].join(" "),
            // Cream on ink, for a press inside a dark card where lime
            // would be the second lime on one screen.
            paper: [
                "bg-brand-paper text-brand-ink border-brand-paper",
                // The one value in this file the mockup does not give: it
                // draws paper at rest only. Cream darkened by the same
                // amount ink is (#151412 → #2E2B26), so the pair behave
                // alike under a cursor.
                "hover:bg-[#E3DFD2] hover:border-[#E3DFD2]",
                "active:bg-[#E3DFD2] active:border-[#E3DFD2]",
                "focus-visible:outline-brand-paper",
            ].join(" "),
            // A jump to a section further down the same page. Filled,
            // so a row of them reads as one block rather than eight
            // outlines competing with the words around them.
            chipOnInk: [
                "bg-[#24221F] text-brand-paper border-[#24221F]",
                "hover:bg-[#2E2B26] hover:border-[#2E2B26]",
                "active:bg-[#2E2B26] active:border-[#2E2B26]",
                "focus-visible:outline-brand-paper",
            ].join(" "),
            // What finishes a form, on cream.
            ink: [
                "bg-brand-ink text-brand-paper border-brand-ink",
                "hover:bg-[#2E2B26] hover:border-[#2E2B26]",
                "active:bg-[#2E2B26] active:border-[#2E2B26]",
                "focus-visible:outline-brand-ink",
            ].join(" "),
            // The second choice on cream. Its border does not change on
            // hover -- only onInk's does, which is the mockup's own
            // inconsistency and is kept.
            outline: [
                "bg-transparent text-brand-ink border-brand-ink",
                "hover:bg-brand-ink/8 active:bg-brand-ink/8",
                "focus-visible:outline-brand-ink",
            ].join(" "),
            // The second choice on a place's own page, filled rather
            // than outlined (212, 213): a page that is somebody's
            // shopfront carries its colour in the cards, and a row of
            // outlined pills under the name read as a form. Cream
            // darkened enough to sit on #F4F0E6 without a border.
            //
            // Not in 191, which was drawn before the place page was.
            soft: [
                "bg-[#E7E2D6] text-brand-ink border-[#E7E2D6]",
                "hover:bg-[#DBD5C6] hover:border-[#DBD5C6]",
                "active:bg-[#DBD5C6] active:border-[#DBD5C6]",
                "focus-visible:outline-brand-ink",
            ].join(" "),
            // A way out, on cream.
            quiet: [
                "bg-transparent text-brand-ink border-transparent",
                "hover:bg-brand-ink/8 active:bg-brand-ink/8",
                "focus-visible:outline-brand-ink",
            ].join(" "),
            // Only the step that actually deletes. Coral with ink text,
            // not red with red text: it has to look like a button people
            // can read, because the ones who press it meant to.
            danger: [
                "bg-[#FF6B4A] text-brand-ink border-[#FF6B4A]",
                "hover:bg-[#E86244] hover:border-[#E86244]",
                "active:bg-[#E86244] active:border-[#E86244]",
                "focus-visible:outline-brand-ink",
            ].join(" "),
        },
        size: {
            // sm is the only size in the body face. Inter 600 at 15px,
            // with no letter spacing -- the display face at 15px reads as
            // a shouted label rather than a small button.
            sm: "min-h-11 gap-2 px-[18px] font-sans text-[15px] leading-none font-semibold",
            md: "min-h-[52px] gap-2 px-[26px] font-heading text-[17px] leading-none font-extrabold tracking-[-0.01em]",
            lg: "min-h-[60px] gap-2.5 px-[30px] font-heading text-[18px] leading-none font-extrabold tracking-[-0.01em]",
            // Square, so the pill is a circle. Nothing smaller than 44.
            "icon-sm": "min-h-11 w-11 gap-2 p-0 font-sans text-[15px] leading-none font-semibold",
            icon: "min-h-[52px] w-[52px] gap-2 p-0 font-heading text-[17px] leading-none font-extrabold tracking-[-0.01em]",
        },
        block: {
            true: "w-full",
            false: "",
        },
    },
    defaultVariants: {
        size: "md",
        block: false,
    },
})

// The spinner from the mockup: a three-quarter arc in the label's own
// colour, turning. 20px at every size, because it sits beside words that
// are 15 to 18px and a spinner that changed size with them would wobble.
function Spinner() {
    return (
        <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="flex-none animate-spin"
        >
            <path d="M10 3a7 7 0 1 0 7 7" />
        </svg>
    )
}

function Button({
    className,
    variant,
    size,
    block,
    busy = false,
    disabled,
    children,
    ...props
}: ButtonPrimitive.Props &
    Omit<VariantProps<typeof buttonVariants>, "variant"> & {
        // Required, with no default. A button whose variant is a matter
        // of whatever the component happens to fall back to is how 108
        // of them ended up 32px tall; this way the compiler asks.
        variant: NonNullable<VariantProps<typeof buttonVariants>["variant"]>
        // Working on it: the spinner comes in before the words and the
        // button stops answering, so the same save cannot be sent twice.
        // Not faded, because it is not unavailable -- it is busy.
        busy?: boolean
    }) {
    // A button that navigates is a link, and has to say so. base-ui
    // puts role="button" on anything that is not a native <button>,
    // so "Claim your free page" was reaching screen readers as a
    // button while behaving like a link. Its own props go on last,
    // so naming the role here puts it back.
    const rendersALink =
        isValidElement<{ href?: unknown }>(props.render) &&
        props.render.props.href != null

    return (
        <ButtonPrimitive
            data-slot="button"
            role={rendersALink ? "link" : undefined}
            data-busy={busy || undefined}
            aria-busy={busy || undefined}
            className={cn(
                buttonVariants({ variant, size, block }),
                className,
            )}
            {...props}
            disabled={busy || disabled}
        >
            {busy && <Spinner />}
            {children}
        </ButtonPrimitive>
    )
}

export { Button, buttonVariants }

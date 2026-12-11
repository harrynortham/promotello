import type { ReactNode } from "react";

// The one field style for every form in the business dashboard
// (mockups 243, 244 and 245).
//
// It replaces the cream field, which was defined five separate times
// -- profile-form-parts, the page editor, the poster designer, the
// new-card steps, and a second dark one inside location-fields --
// plus two wrappers of descendant selectors that repainted
// LocationFields and the reward fields from outside, and the white
// Input and Textarea primitives that four more dashboard forms used
// straight. Every value below is measured off 245.
//
// Not the primitives themselves: components/ui/input.tsx is shared
// with sign-in, the customer side, admin and the setup flow's paper
// cards, which stay light. The dashboard passes these instead.

// Fill #2E2B27, a 2px #8C877D outline, 14px corners, 52 tall, 16px
// text, cream typed, #A8A39A placeholder. The cursor turns the
// outline lime, with no glow and no shadow; something wrong turns it
// coral. Both are said on the outline, so a field never relies on a
// ring the browser draws differently.
//
// ring-0 twice over: the Input and Textarea primitives draw a 3px
// ring of their own on focus and when something is wrong, and a
// class that only sets a colour leaves that ring standing.
//
// color-scheme: dark is what the browser draws its own parts from --
// the calendar and clock buttons in a date or time field, the
// spinner on a number, the list a select drops down. Without it
// they come out of the light theme: black icons on a dark field.
const BASE =
    "[color-scheme:dark] w-full rounded-[14px] border-2 border-[#8C877D] bg-[#2E2B27] text-[16px] text-[#F4F0E6] outline-none transition-colors placeholder:text-[#A8A39A] focus-visible:border-[#C8F53C] focus-visible:ring-0 aria-invalid:border-[#FF6B4A] aria-invalid:ring-0";

// A field nobody may change here: dashed and dimmed, with a line
// under it saying why (245).
const LOCKED =
    "disabled:border-dashed disabled:text-[#A8A39A] disabled:opacity-75 disabled:cursor-not-allowed";

export const FIELD = `min-h-[52px] px-4 ${BASE} ${LOCKED}`;

// The one field that is not one line. 104 is 245's minimum; it grows
// by the handle in the corner.
export const AREA = `min-h-[104px] resize-y px-4 py-3.5 leading-[1.45] ${BASE} ${LOCKED}`;

// The same field with room for the chevron drawn over it: it
// ends 38px in, so the answer stops clear of it.
export const SELECT = `${FIELD} appearance-none pr-12`;

export const LABEL = "text-[14px] font-semibold text-[#F4F0E6]";
export const HINT = "text-[13px] leading-[1.35] text-[#A8A39A]";

// The chevron over a select (245). Drawn rather than left to the
// browser, which paints its own, small and hard against the edge.
//
// 18px from the edge, not 245's 16: the text sits 18 in (a 2px
// border and px-4), so 16 put the chevron closer to the edge than
// anything else in the field and it read as crowding the corner.
// 20px rather than 18 for the same reason -- at 18 it was the
// smallest thing on the row. Centred by translate, so it stays put
// if the field grows.
export function WithChevron({
    children,
    // Off on the light surfaces, which keep the browser's own.
    when = true,
    // "inline-block" for a select that sizes to its answer rather
    // than filling the row.
    className = "block",
}: {
    children: ReactNode;
    when?: boolean;
    className?: string;
}) {
    if (!when) return children;

    return (
        <span className={`relative ${className}`}>
            {children}

            <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#F4F0E6"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute right-[18px] top-1/2 -translate-y-1/2"
            >
                <path d="M6 9l6 6 6-6" />
            </svg>
        </span>
    );
}

// Two parts in one field: the bit we own in grey, the bit they own in
// cream and bold (245).
export function LinkField({
    fixed,
    children,
}: {
    fixed: string;
    children: ReactNode;
}) {
    return (
        <span className="flex min-h-[52px] min-w-0 flex-1 basis-[260px] items-center rounded-[14px] border-2 border-[#8C877D] bg-[#2E2B27] pl-4 text-[16px] focus-within:border-[#C8F53C]">
            <span className="flex-none text-[#A8A39A]">{fixed}</span>
            {children}
        </span>
    );
}

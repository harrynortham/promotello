import type { LayoutChoice } from "./make-it-yours";

// Which of the database's eleven layouts can draw which target. A
// review layout on a stamp card poster would make a sheet nobody can
// use, so the picker only offers the ones that fit.
export const LAYOUTS: Record<string, LayoutChoice[]> = {
    offer: [
        { value: "classic", label: "Classic" },
        { value: "code_first", label: "Code first" },
        { value: "bold", label: "Bold" },
        { value: "minimal", label: "Minimal" },
    ],
    business: [
        { value: "classic", label: "Classic" },
        { value: "code_first", label: "Code first" },
        { value: "minimal", label: "Minimal" },
    ],
    follow: [{ value: "follow", label: "Follow" }],
    review: [
        { value: "review_quiet", label: "Quiet" },
        { value: "review_bold", label: "Bold" },
        { value: "review_code_first", label: "Code first" },
    ],
    stamp_card: [
        { value: "stamp_card", label: "Card" },
        { value: "stamp_strip", label: "Strip" },
    ],
};

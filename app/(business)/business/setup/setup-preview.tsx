// The page they are building, as the mockups draw it beside every
// step (172 to 176): a phone-framed card that starts as three dashed
// boxes and fills in with their real answers as they go.
//
// Their words, not sample ones. A box stays dashed until there is
// something real to put in it, which is what makes it worth looking
// at: the gaps are the rest of the flow.

function Placeholder({ children }: { children: React.ReactNode }) {
    return (
        <span className="rounded-[12px] border-2 border-dashed border-[#C9C2B2] p-2.5 text-center text-[11px] font-semibold text-[#8A857B]">
            {children}
        </span>
    );
}

// A label with its answer to the right, under a hairline: how mockup
// 192 draws the hours and the address once they are known, in place of
// the dashed box they share.
function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <span className="flex justify-between gap-2 border-t border-[#D3CDBF] py-[9px] text-[12.5px] font-semibold">
            {label}
            <span className="text-right font-medium text-[#4F4A42]">{children}</span>
        </span>
    );
}

function Filled({ children }: { children: React.ReactNode }) {
    return (
        <span className="rounded-[12px] bg-[#E8E2D3] p-2.5 text-center text-[11px] font-semibold text-[#151412]">
            {children}
        </span>
    );
}

import { inkOn } from "@/lib/bio-sections";

export function SetupPreview({
    name,
    kind,
    description,
    offer,
    where,
    hours,
    street,
    initials,
    colour = "#151412",
    handle,
}: {
    name: string;
    kind: string | null;
    description?: string | null;
    offer?: string | null;
    where?: string | null;
    hours?: string | null;
    street?: string | null;
    initials: string;
    colour?: string;
    // Shown under the card once they have one (mockup 173).
    handle?: string | null;
}) {
    return (
        <div className="w-full max-w-[300px]">
            <div
                role="img"
                aria-label="Your page so far"
                className="flex w-full flex-col gap-2.5 rounded-[26px] border-[5px] border-[#3A3731] bg-[#F4F0E6] p-3.5 text-[#151412]"
            >
                <span className="flex items-center gap-2">
                    <span
                        className="flex size-8 flex-none items-center justify-center rounded-full font-heading text-[12px] font-extrabold"
                        style={{ background: colour, color: inkOn(colour) }}
                    >
                        {initials}
                    </span>

                    <span className="flex min-w-0 flex-col">
                        <span className="font-heading text-[16px] font-extrabold leading-[1.05] tracking-[-0.3px]">
                            {name}
                        </span>

                        {kind && (
                            <span className="text-[10px] font-semibold text-[#4F4A42]">{kind}</span>
                        )}
                    </span>
                </span>

                {description?.trim() ? (
                    <Filled>{description.trim()}</Filled>
                ) : (
                    <Placeholder>A line about you</Placeholder>
                )}

                {offer?.trim() ? (
                    <Filled>{offer.trim()}</Filled>
                ) : (
                    <Placeholder>Your first offer</Placeholder>
                )}

                {/* One dashed box until either is answered, then the
                    rows mockup 192 draws in its place: Hours above
                    Find us, each a label with its answer to the right. */}
                {hours?.trim() || street?.trim() || where?.trim() ? (
                    <span className="flex flex-col">
                        {hours?.trim() && <Row label="Hours">{hours.trim()}</Row>}
                        {(street?.trim() || where?.trim()) && (
                            <Row label="Find us">{street?.trim() || where?.trim()}</Row>
                        )}
                    </span>
                ) : (
                    <Placeholder>Your hours and how to find you</Placeholder>
                )}
            </div>

            {handle && (
                <span className="mt-4 flex justify-center">
                    <span className="rounded-full bg-[#151412] px-3.5 py-2 font-mono text-[13px] font-semibold text-[#D9D4C8]">
                        promotello.com/@{handle}
                    </span>
                </span>
            )}
        </div>
    );
}

// Two letters from the name, the same rule the real page uses when a
// business has no logo.
export function initialsOf(name: string) {
    const letters = name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join("");

    return letters || "?";
}

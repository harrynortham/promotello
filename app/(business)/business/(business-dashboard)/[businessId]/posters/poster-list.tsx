import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { posterSize } from "@/lib/poster-sizes";
import type { QrTarget } from "@/lib/qr-target";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// Mockup 99. One card per poster: what it is, where it points, how
// many people scanned it, and the four things you can do to it.

export type PosterRow = {
    id: string;
    label: string;
    layout: string;
    size: string | null;
    target: QrTarget;
    scansThisWeek: number;
    scansAllTime: number;
    archivedAt: string | null;
    // Down, but somebody is still scanning it: the sheet is
    // on a wall and nobody took it off.
    stillScanned?: boolean;
};

const LEAD =
    "inline-flex min-h-[44px] items-center rounded-full border-0 bg-brand-accent px-4 text-[14px] font-semibold text-[#151412]";

const QUIET =
    "inline-flex min-h-[44px] items-center rounded-full border-2 border-[#4A463F] bg-transparent px-4 text-[14px] font-semibold text-brand-paper";

// What the business calls this kind of poster. The layout is the
// code's word; this is the one on the screen.
const KIND: Record<string, string> = {
    classic: "Offer poster",
    code_first: "Code-first poster",
    bold: "Bold poster",
    minimal: "Minimal poster",
    follow: "Follow card",
    review_quiet: "Review card",
    review_bold: "Review card",
    review_code_first: "Review card",
    stamp_card: "Stamp card poster",
    stamp_strip: "Stamp card strip",
    wifi: "Wifi card",
};

function takesPeopleTo(target: QrTarget) {
    if (target.kind === "offer") return target.name ?? "An offer";
    if (target.kind === "card") return "Your stamp card";
    if (target.kind === "follow") return "Follow your place";
    if (target.kind === "review") return "Your Google reviews";
    return "Your page";
}

function Thumb({ layout }: { layout: string }) {
    // The shape of the sheet rather than a drawing of it: the real
    // poster is rendered on the print and look screens, at the size it
    // prints, and a 92px copy of it would be a smudge.
    const bars = layout === "code_first" ? ["50%", "30%"] : ["70%", "50%"];

    return (
        <span
            aria-hidden="true"
            className="box-border block w-[92px] flex-none rounded-[8px] bg-[#3A3731] p-[9px] [aspect-ratio:148/210] [zoom:0.62]"
        >
            <span className="flex h-full flex-col gap-[7px]">
                {bars.map((width) => (
                    <span
                        key={width}
                        className="block h-[10px] rounded-[3px] bg-brand-paper"
                        style={{ width }}
                    />
                ))}
                <span className="mt-auto block aspect-square w-[46%] rounded-[4px] bg-brand-paper" />
            </span>
        </span>
    );
}

function Poster({
    poster,
    base,
    canManage,
}: {
    poster: PosterRow;
    base: string;
    canManage: boolean;
}) {
    return (
        <li className="flex flex-col gap-3 border-t border-[#3A3731] py-[18px]">
            <div className="flex flex-wrap items-center gap-4">
                <Thumb layout={poster.layout} />

                <span className="flex min-w-0 flex-[1_1_220px] flex-col gap-[3px]">
                    <span className="font-heading text-[21px] font-extrabold">{poster.label}</span>
                    <span className="text-[14px] text-[#D9D4C8]">
                        {KIND[poster.layout] ?? "Poster"} · {posterSize(poster.size).label}
                    </span>
                    <span className="text-[14px]">
                        <span className="text-[#A8A39A]">Takes people to: </span>
                        {takesPeopleTo(poster.target)}
                    </span>
                </span>

                <span className="flex flex-col items-end">
                    <span className="font-heading text-[28px] font-extrabold leading-none">
                        {poster.scansThisWeek}
                    </span>
                    <span className="text-[13px] text-[#A8A39A]">scans this week</span>
                    <span className="text-[13px] text-[#A8A39A]">{poster.scansAllTime} in all</span>
                </span>
            </div>

            {/* What is wrong with it, in the business's own terms --
                and the way out, which is pointing it somewhere new
                rather than reprinting. */}
            {poster.target.problem && (
                <p className="m-0 text-[14px] text-[#D9D4C8]">
                    {poster.target.problem}{" "}
                    <Link href={`${base}/${poster.id}/point`} className="underline underline-offset-4">
                        Point it somewhere new
                    </Link>
                </p>
            )}

            {poster.target.limited && (
                <p className="m-0 text-[14px] text-[#D9D4C8]">{poster.target.limited}</p>
            )}

            <div className="flex flex-wrap gap-2">
                <Link href={`${base}/${poster.id}/print`} className={LEAD}>
                    Print it again
                </Link>
                {/* Printing one again is any member's job: they are
                    the ones at the printer. Changing where it points,
                    how it looks or whether it exists is the owner's,
                    and the routes behind these already turn a member
                    away -- so drawing them was offering a door that
                    does not open. */}
                {canManage && (
                    <>
                        <Link href={`${base}/${poster.id}/point`} className={QUIET}>
                            Point it somewhere else
                        </Link>
                        <Link href={`${base}/${poster.id}/look`} className={QUIET}>
                            Change the look
                        </Link>
                        <Link href={`${base}/${poster.id}/down`} className={QUIET}>
                            Take it down
                        </Link>
                    </>
                )}
            </div>
        </li>
    );
}

export function PosterList({
    base,
    posters,
    takenDown,
    planLine,
    restore,
    canManage,
}: {
    base: string;
    posters: PosterRow[];
    takenDown: PosterRow[];
    // The plan's own words when the limit is reached, or null.
    planLine: { title: string; body: string } | null;
    restore: (formData: FormData) => Promise<void>;
    // Owner or admin. A member prints; they do not rearrange.
    canManage: boolean;
}) {
    // The mockup draws two columns because both have something in
    // them. With no plan line and nothing taken down, a 40% empty
    // column is just the list squeezed for no reason.
    const aside = Boolean(planLine) || takenDown.length > 0;

    return (
        <div className="flex flex-wrap items-start gap-6">
            <div
                className={`flex min-w-0 flex-col gap-4 ${
                    aside ? "flex-[3_1_460px]" : "flex-[1_1_100%]"
                }`}
            >
                <section className="flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]">
                    <h2 className="m-0 font-heading text-[22px] font-extrabold">Up in your place</h2>

                    <ul className="m-0 flex list-none flex-col p-0">
                        {posters.map((poster) => (
                            <Poster key={poster.id} poster={poster} base={base} canManage={canManage} />
                        ))}
                    </ul>
                </section>
            </div>

            {aside && (
            <div className="flex min-w-0 flex-[2_1_300px] flex-col gap-4">
                {planLine && (
                    <Alert kind="plan">
                        <AlertTitle>{planLine.title}</AlertTitle>
                        <AlertDescription>{planLine.body}</AlertDescription>
                    </Alert>
                )}

                {/* The mockup draws this beside the list. A poster that
                    is down is still stuck to a wall somewhere, which is
                    the whole reason the code keeps working. */}
                {takenDown.length > 0 && (
                    <section className="flex flex-col gap-3 rounded-[24px] bg-[#24221F] p-6 text-brand-paper">
                        <h2 className="m-0 font-heading text-[22px] font-extrabold leading-[1.05]">
                            Taken down
                        </h2>

                        <ul className="m-0 flex list-none flex-col gap-3 p-0">
                            {takenDown.map((poster) => (
                                <li key={poster.id} className="flex flex-col gap-2">
                                    <span className="text-[15px] font-semibold">{poster.label}</span>
                                    <span className="text-[14px] text-[#A8A39A]">
                                        Taken down {whenDown(poster.archivedAt)} · {poster.scansAllTime} scans in all
                                    </span>
                                    {poster.stillScanned && (
                                        <span className="text-[14px] text-brand-paper">
                                            Somebody scanned this one this week, so it is still up somewhere.
                                        </span>
                                    )}
                                    <form action={restore}>
                                        <input type="hidden" name="codeId" value={poster.id} />
                                        <button type="submit" className={QUIET}>
                                            Bring it back
                                        </button>
                                    </form>
                                </li>
                            ))}
                        </ul>

                        <p className="m-0 text-[15px] leading-[1.5] text-[#A8A39A]">
                            Still stuck to a wall somewhere? Bring it back and the code works again.
                        </p>
                    </section>
                )}
            </div>
            )}
        </div>
    );
}

function whenDown(at: string | null) {
    if (!at) return "";

    return new Date(at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        timeZone: DEFAULT_TIME_ZONE,
    });
}

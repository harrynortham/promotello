// Following nowhere yet (mockup 161). Two ways to start, both of
// them a thing that happens in a shop rather than a search anybody
// would run here -- which is why there is no "Find places" button on
// it any more.

const WAYS = [
    "Scan the QR code on its poster, then tap Follow.",
    "Open its page from a link it shared, then tap Follow.",
] as const;

export function NothingFollowed() {
    return (
        <div className="flex max-w-[560px] flex-col gap-3">
            <section className="flex flex-col gap-3 rounded-[22px] border-2 border-[#151412] p-[18px]">
                <span
                    aria-hidden="true"
                    className="flex size-12 items-center justify-center rounded-[50%] bg-[#151412] text-brand-paper"
                >
                    <svg
                        width="26"
                        height="26"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M4 10l1.5-5h13L20 10" />
                        <path d="M5 10v9h14v-9" />
                        <path d="M4 10h16" />
                        <path d="M10 19v-5h4v5" />
                    </svg>
                </span>

                <h2 className="m-0 font-heading text-[26px] font-extrabold leading-none tracking-[-0.6px]">
                    You&rsquo;re not following anywhere yet
                </h2>

                <p className="m-0 text-[16px] leading-[1.5] text-[#4F4A42]">
                    Follow a place and you hear first when it drops an offer. Two ways to do it:
                </p>

                <ol className="m-0 flex list-none flex-col gap-3 p-0">
                    {WAYS.map((way, index) => (
                        <li key={way} className="flex items-start gap-3">
                            <span
                                aria-hidden="true"
                                className="flex size-7 flex-none items-center justify-center rounded-[50%] border-2 border-[#151412] font-heading text-[14px] font-extrabold"
                            >
                                {index + 1}
                            </span>

                            <span className="pt-0.5 text-[16px] leading-[1.45]">{way}</span>
                        </li>
                    ))}
                </ol>
            </section>

            <section className="flex flex-col gap-1.5 rounded-[22px] bg-[#E8E2D3] p-[18px]">
                <h2 className="m-0 font-heading text-[18px] font-extrabold tracking-[-0.3px]">
                    Already got a stamp card somewhere?
                </h2>

                <p className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                    Open the card, tap the place&rsquo;s name, and follow it from its page.
                </p>
            </section>
        </div>
    );
}

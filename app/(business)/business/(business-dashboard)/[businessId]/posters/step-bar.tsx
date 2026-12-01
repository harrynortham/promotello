// The step bar mockups 100 to 102 carry across the three screens.
// A step behind you is a tick, the one you are on is lime, the rest
// are quiet.

const STEPS = ["What it's for", "Make it yours", "Print it"] as const;

export function StepBar({
    at,
    onGo,
}: {
    at: 0 | 1 | 2;
    // Going back is always safe, so a step you have been through is a
    // way back to it. Forward is not offered: the step you are on is
    // what decides whether the next one can be reached.
    onGo?: (step: 0 | 1 | 2) => void;
}) {
    return (
        <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
            {STEPS.map((label, index) => {
                const done = index < at;
                const here = index === at;
                const back = done && Boolean(onGo);

                const inside = (
                    <>
                        <span
                            className={`flex size-7 items-center justify-center rounded-full text-[13px] font-bold ${
                                here || done
                                    ? "bg-[#151412] text-brand-paper"
                                    : "bg-[#3A3731] text-[#A8A39A]"
                            }`}
                        >
                            {done ? "✓" : index + 1}
                        </span>
                        {label}
                    </>
                );

                const shape = `flex min-h-[40px] items-center gap-2 rounded-full py-0 pl-1.5 pr-3.5 text-[15px] font-semibold ${
                    here || done ? "bg-brand-accent text-[#151412]" : "bg-[#24221F] text-[#A8A39A]"
                }`;

                return (
                    <li key={label} aria-current={here ? "step" : undefined}>
                        {back ? (
                            <button
                                type="button"
                                onClick={() => onGo?.(index as 0 | 1 | 2)}
                                className={`${shape} cursor-pointer border-0 font-[inherit]`}
                            >
                                {inside}
                            </button>
                        ) : (
                            <span className={shape}>{inside}</span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

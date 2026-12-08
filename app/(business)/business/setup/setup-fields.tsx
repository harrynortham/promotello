"use client";

import { AlertFieldError } from "@/components/ui/alert";

// The form parts every setup step is built from, at the mockups'
// values: a 52px field in a 2px #4A463F box on the dark background, a
// 44px pill for a choice, and the heading pair over them.

export function StepHeading({ title, blurb }: { title: string; blurb?: string }) {
    return (
        <div className="flex flex-col gap-1.5">
            <h1 className="m-0 font-heading text-[34px] font-extrabold leading-[0.98] tracking-[-1.2px] lg:text-[48px]">
                {title}
            </h1>

            {blurb && <p className="m-0 text-[17px] leading-[1.45] text-[#A8A39A]">{blurb}</p>}
        </div>
    );
}

export function Field({
    label,
    htmlFor,
    hint,
    optional = false,
    error,
    children,
}: {
    label: string;
    // The input this labels. Without it the label was a <span>, so
    // nothing tied the words to the box: a screen reader read an
    // unlabelled text field, tapping the words did not focus it, and
    // getByLabel could not find it either -- which is how the tests
    // missed it (M12).
    htmlFor?: string;
    hint?: string;
    optional?: boolean;
    error?: string;
    children: React.ReactNode;
}) {
    // A real label where there is something to point at, and the same
    // words either way. Not every Field wraps a single control -- the
    // day pills and the colour swatches are groups, and a label
    // pointing at one of several is worse than none.
    const Words = htmlFor ? "label" : "span";

    return (
        <div className="flex flex-col gap-2">
            <Words
                className="text-[14px] font-semibold"
                {...(htmlFor ? { htmlFor } : {})}
            >
                {label}
                {optional && <span className="ml-1.5 font-normal text-[#A8A39A]">(optional)</span>}
            </Words>

            {/* The same error colour as the message under it, and as
                every other field on the site: a field that failed
                validation looks failed, not merely unfocused. */}
            <div
                className={`flex items-center rounded-[14px] border-2 bg-[#151412] ${
                    error ? "border-[#E03131]" : "border-[#4A463F] focus-within:border-[#C8F53C]"
                }`}
            >
                {children}
            </div>

            {error ? (
                <AlertFieldError id={`${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-error`}>
                    {error}
                </AlertFieldError>
            ) : (
                hint && <span className="text-[14px] text-[#A8A39A]">{hint}</span>
            )}
        </div>
    );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <input
            {...props}
            className={`min-h-[52px] w-full min-w-0 flex-1 border-0 bg-transparent px-3.5 text-[16px] font-medium text-[#F4F0E6] outline-none placeholder:text-[#8A857B] ${props.className ?? ""}`}
        />
    );
}

// A row of choices, as buttons rather than a select: mockups 172 and
// 180 draw every kind of place at once, because a list you can see is
// quicker than one you have to open.
export function ChoicePills<T extends string>({
    label,
    options,
    value,
    onChange,
    error,
}: {
    label: string;
    options: { value: T; label: string }[];
    value: T | null;
    onChange: (next: T) => void;
    // Pressing on without choosing one has to say so. Without this
    // the message had nowhere to appear and the button simply did
    // nothing, which is the worst of both.
    error?: string;
}) {
    return (
        <div className="flex flex-col gap-2">
            <span id={`${label}-label`} className="text-[14px] font-semibold">
                {label}
            </span>

            {/* A radio group, not a row of buttons: a screen reader
                should hear how many there are and which is chosen. */}
            <div role="radiogroup" aria-labelledby={`${label}-label`} className="flex flex-wrap gap-2">
                {options.map((option) => {
                    const on = option.value === value;

                    return (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => onChange(option.value)}
                            className={`inline-flex min-h-11 items-center rounded-full border-2 px-4 text-[15px] font-semibold ${
                                on
                                    ? "border-[#F4F0E6] bg-[#F4F0E6] text-[#151412]"
                                    : "border-[#4A463F] bg-transparent text-[#F4F0E6]"
                            }`}
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>

            {error && (
                <AlertFieldError id={`${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-error`}>
                    {error}
                </AlertFieldError>
            )}
        </div>
    );
}

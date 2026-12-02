"use client";

// The bar at the foot of Business profile (mockups 60 and 150).
//
// It shows only once something has changed, counts what, and offers
// to put it back. Lime, 20 radius, 12/12/12/20 padding; the save
// button ink at 999 with 16/800; Discard plain at 15/600.
//
// Three things the mockup cannot draw, because a drawing has no
// keyboard and no phone chrome:
//
//   - it sits above the phone's tab bar rather than under it
//   - it sits above the on-screen keyboard, which is what the
//     dynamic viewport unit is for: 100dvh moves when the keyboard
//     opens and 100vh does not
//   - the form carries padding the height of the bar, so the last
//     field is reachable when it is showing

export function ProfileSaveBar({
    changes,
    saving,
    saved,
    onSave,
    onDiscard,
}: {
    changes: number;
    saving: boolean;
    saved: boolean;
    // Called rather than left to the form's submit event. The bar is
    // sticky and re-renders as the count changes, and a submit that
    // depends on the button still being the same node in the same
    // form is a submit that sometimes does not happen.
    onSave: () => void;
    onDiscard: () => void;
}) {
    const showing = changes > 0 || saving || saved;

    if (!showing) return null;

    return (
        <div className="pointer-events-none sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-30 flex justify-center lg:bottom-6">
            <div className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-[20px] bg-[#C8F53C] py-3 pl-5 pr-3 text-[#151412]">
                <span className="min-w-0 text-[16px] font-semibold">
                    {saving
                        ? "Saving…"
                        : saved && changes === 0
                          ? "Saved."
                          : `${changes} ${changes === 1 ? "change" : "changes"} not saved`}
                </span>

                <span className="flex flex-none items-center gap-1">
                    {changes > 0 && !saving && (
                        <button
                            type="button"
                            onClick={onDiscard}
                            className="flex h-12 items-center px-4 text-[15px] font-semibold text-[#151412] underline underline-offset-4"
                        >
                            Discard
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={onSave}
                        disabled={saving || changes === 0}
                        className="flex h-12 items-center justify-center rounded-full bg-[#151412] px-[22px] font-heading text-[16px] font-extrabold text-[#F4F0E6] disabled:opacity-50"
                    >
                        {saving ? "Saving…" : "Save changes"}
                    </button>
                </span>
            </div>
        </div>
    );
}

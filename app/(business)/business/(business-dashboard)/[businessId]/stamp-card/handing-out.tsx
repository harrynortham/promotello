"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { closeStampCardProgram, reopenStampCardProgram, setStampCardProgramActive } from "./actions";

// Whether a card is being handed out is the one thing on this page that
// changes what customers can do, and it used to happen on a single
// press. Both directions ask first, and say what the answer does to the
// people already holding one — which is nothing.

export function StopHandingOut({
    businessId,
    programId,
    programName,
    holders,
}: {
    businessId: string;
    programId: string;
    programName: string;
    holders: number;
}) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <Button type="button" variant="onInk" onClick={() => setIsOpen(true)}>
                Stop handing this out
            </Button>

            <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Stop handing out {programName}?</DialogTitle>

                        <DialogDescription>
                            It stops being the card on offer. You can hand it out again
                            whenever you like, as long as you haven&rsquo;t started
                            another one in the meantime.
                        </DialogDescription>
                    </DialogHeader>

                    <ul className="space-y-2 text-sm text-brand-ink/75">
                        <li>
                            <strong className="font-semibold text-brand-ink">
                                Nobody new can join it.
                            </strong>{" "}
                            It comes off your page, and a QR poster pointing at
                            it tells people the card is closed.
                        </li>

                        <li>
                            <strong className="font-semibold text-brand-ink">
                                {holders === 0
                                    ? "Nobody is holding one yet."
                                    : holders === 1
                                        ? "The 1 customer holding one carries on."
                                        : `The ${holders} customers holding one carry on.`}
                            </strong>{" "}
                            {holders === 0
                                ? "Nothing is lost either way."
                                : "They fill it and claim what they were promised, once. It doesn't start again: when it's full they're given whatever card you're handing out then, and their next stamp goes on that."}
                        </li>

                        <li>
                            It leaves you free to start a card with a different deal, since
                            only one card at a time takes new joiners.
                        </li>
                    </ul>

                    <form action={closeStampCardProgram}>
                        <input type="hidden" name="businessId" value={businessId} />
                        <input type="hidden" name="programId" value={programId} />

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="onInk"
                                size="lg"
                                onClick={() => setIsOpen(false)}
                            >
                                Keep handing it out
                            </Button>

                            <Button variant="primary" type="submit" size="lg">
                                Stop handing it out
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

export function StartHandingOutAgain({
    businessId,
    programId,
    programName,
    // The card now on offer, if there is one: reopening this card would
    // mean two taking joiners at once, which isn't allowed.
    openCardName,
}: {
    businessId: string;
    programId: string;
    programName: string;
    openCardName: string | null;
}) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <Button type="button" variant="onInk" onClick={() => setIsOpen(true)}>
                Start handing this out again
            </Button>

            <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {openCardName
                                ? `${openCardName} is the card on offer`
                                : `Hand out ${programName} again?`}
                        </DialogTitle>

                        <DialogDescription>
                            {openCardName
                                ? `Only one card at a time takes new joiners. Stop handing out ${openCardName} first, then this one can go back on offer.`
                                : "It goes back on your page, with the stamps and reward it already promises, and customers can join it again. Anyone who finished it while it was closed picks it up again from where their stamps stand."}
                        </DialogDescription>
                    </DialogHeader>

                    {openCardName ? (
                        <DialogFooter>
                            <Button variant="primary" type="button" size="lg" onClick={() => setIsOpen(false)}>
                                I see
                            </Button>
                        </DialogFooter>
                    ) : (
                        <form action={reopenStampCardProgram}>
                            <input type="hidden" name="businessId" value={businessId} />
                            <input type="hidden" name="programId" value={programId} />

                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="onInk"
                                    size="lg"
                                    onClick={() => setIsOpen(false)}
                                >
                                    Leave it closed
                                </Button>

                                <Button variant="primary" type="submit" size="lg">
                                    Hand it out again
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

// A card saved for later, and the way out of it (H5).
//
// "Save it for later" on the last step of the wizard writes
// is_active=false, which is also what the off switch writes -- so a
// card that had never been handed out appeared under "Finished with /
// Stopped / Nobody left on it" and had no action of any kind on its
// edit page. The only way to put it on offer was to make the card
// again, and doing that failed on its name.
//
// Carries id="reopen" because the cards list links here with #reopen.
export function HandOutADraft({
    businessId,
    programId,
    programName,
    // Whichever card is taking joiners: only one may at a time.
    openCardName,
    // Free includes making a card, not handing one out. The trigger
    // refuses it either way; this is so the screen says why first,
    // rather than bouncing them back with ?error=pro.
    canHandOut,
}: {
    businessId: string;
    programId: string;
    programName: string;
    openCardName: string | null;
    canHandOut: boolean;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const blocked = openCardName ?? (canHandOut ? null : "");

    return (
        <>
            <Button id="reopen" type="button" variant="onInk" onClick={() => setIsOpen(true)}>
                Hand it out
            </Button>

            <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {openCardName
                                ? `${openCardName} is the card on offer`
                                : canHandOut
                                    ? `Hand out ${programName}?`
                                    : "Handing a card out is on Growth"}
                        </DialogTitle>

                        <DialogDescription>
                            {openCardName
                                ? `Only one card at a time takes new joiners. Stop handing out ${openCardName} first, then this one can go on your page.`
                                : canHandOut
                                    ? "It goes on your page, and people can start collecting from their next visit. You can stop handing it out whenever you like."
                                    : "You can build a card and keep it on Free. Putting it on your page, so people can start collecting, comes with Growth."}
                        </DialogDescription>
                    </DialogHeader>

                    {blocked !== null ? (
                        <DialogFooter>
                            {canHandOut ? null : (
                                <Button
                                    variant="primary"
                                    size="lg"
                                    render={<Link href={`/business/${businessId}/billing`} />}
                                    nativeButton={false}
                                >
                                    See Growth
                                </Button>
                            )}

                            <Button
                                variant={canHandOut ? "primary" : "onInk"}
                                type="button"
                                size="lg"
                                onClick={() => setIsOpen(false)}
                            >
                                I see
                            </Button>
                        </DialogFooter>
                    ) : (
                        <form action={setStampCardProgramActive}>
                            <input type="hidden" name="businessId" value={businessId} />
                            <input type="hidden" name="programId" value={programId} />
                            <input type="hidden" name="active" value="true" />

                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="onInk"
                                    size="lg"
                                    onClick={() => setIsOpen(false)}
                                >
                                    Keep it for later
                                </Button>

                                <Button variant="primary" type="submit" size="lg">
                                    Hand it out
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

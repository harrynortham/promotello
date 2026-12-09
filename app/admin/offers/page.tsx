"use client";

import { whatWentWrong } from "@/lib/save-errors";
import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FiExternalLink } from "react-icons/fi";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent } from "@/components/ui/card";
import {
    DeclineReason,
    declineReady,
    emptyDecline,
    type Decline,
} from "@/components/decline-reason";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/utils/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { storedImage } from "@/lib/images";

import {
    notifyBusinessOfOfferReview,
    notifyFollowersOfApprovedOffer,
} from "./actions";

type Status = "pending" | "approved" | "rejected" | "suspended";

type Business = {
    id: string;
    name: string;
    approval_status: string;
};

type Offer = {
    id: string;
    slug: string;
    title: string;
    category: string;
    discount: string;
    description: string;
    availability: string;
    expires_at: string;
    created_at: string;
    terms: string;
    image_url: string | null;
    max_redemptions: number | null;
    redemption_count: number;
    approval_status: Status;
    businesses: Business | Business[] | null;
};

type ReviewAction = {
    offerId: string;
    decision: "approved" | "rejected" | "suspended";
    // What it is coming from. "Approve" on a suspended offer is a
    // restoration, and reads nothing like a first approval.
    previous: Status;
} | null;

// A change to a live offer, waiting to be read. The offer beside it is
// what customers are seeing meanwhile.

type Tab = "changed" | "all";


const statusLabels: Record<Status, string> = {
    // Nothing enters "Waiting" any more: an offer is live when the
    // shop presses publish. Kept so an old row reads correctly.
    pending: "Waiting",
    approved: "Live",
    rejected: "Rejected",
    suspended: "Suspended",
};

const pageSize = 25;

function getBusiness(offer: Offer): Business | null {
    return (Array.isArray(offer.businesses) ? offer.businesses[0] : offer.businesses) ?? null;
}

function getBusinessName(offer: Offer) {
    return getBusiness(offer)?.name ?? "Unknown business";
}

function when(value: string) {
    return new Date(value).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

// The row's own menu, as the businesses directory draws it: a
// details element, so Escape and a click outside close it without a
// library and without any of that being written here.
function OfferMenu({
    offer,
    businessLive,
    onRead,
    onReview,
}: {
    offer: Offer;
    // An offer cannot go live before the place it belongs to. The rule
    // is enforced under the UI as well, but it has to be visible or
    // the button is a dead end with no reason given.
    businessLive: boolean;
    onRead: () => void;
    onReview: (next: NonNullable<ReviewAction>) => void;
}) {
    const item =
        "flex w-full min-h-11 items-center px-4 text-left text-[15px] font-semibold hover:bg-brand-paper";

    return (
        <details className="relative inline-block">
            <summary className="list-none [&::-webkit-details-marker]:hidden">
                <span
                    role="button"
                    aria-label={`More for ${offer.title}`}
                    className="flex size-10 cursor-pointer items-center justify-center rounded-xl text-[18px] font-bold"
                >
                    &#8943;
                </span>
            </summary>

            <div className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl border border-[#E5DFD2] bg-white py-1 shadow-lg">
                <button type="button" onClick={onRead} className={item}>
                    Read it
                </button>

                <Link href={`/admin/offers/${offer.id}`} className={item}>
                    View full offer
                </Link>

                {offer.approval_status === "pending" && (
                    <>
                        <button
                            type="button"
                            disabled={!businessLive}
                            onClick={() =>
                                onReview({
                                    offerId: offer.id,
                                    decision: "approved",
                                    previous: offer.approval_status as Status,
                                })
                            }
                            className={`${item} disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                            {businessLive ? "Approve" : "Approve the business first"}
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                onReview({
                                    offerId: offer.id,
                                    decision: "rejected",
                                    previous: offer.approval_status as Status,
                                })
                            }
                            className={`${item} text-[#9B2C14]`}
                        >
                            Reject
                        </button>
                    </>
                )}

                {offer.approval_status === "approved" ? (
                    <button
                        type="button"
                        onClick={() =>
                            onReview({
                                offerId: offer.id,
                                decision: "suspended",
                                previous: offer.approval_status as Status,
                            })
                        }
                        className={`${item} text-[#9B2C14]`}
                    >
                        Take it down
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() =>
                            onReview({
                                offerId: offer.id,
                                decision: "approved",
                                previous: offer.approval_status as Status,
                            })
                        }
                        className={item}
                    >
                        Put it back
                    </button>
                )}
            </div>
        </details>
    );
}

export default function AdminOffersPage() {
    const router = useRouter();

    const [offers, setOffers] = useState<Offer[]>([]);
    // Waiting is the queue, in the order they arrived. Everything else is
    // the catalogue, newest first, for looking an offer up.
    const [tab, setTab] = useState<Tab>("changed");
    const [status, setStatus] = useState<Status | "all">("all");
    // What is typed, and what the list is actually filtered by. They are
    // two things: the box changes on every keystroke, the query on submit.
    const [search, setSearch] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [page, setPage] = useState(1);
    // Bumped to ask for the same filters again, after a decision.
    const [refreshKey, setRefreshKey] = useState(0);
    const [isAllowed, setIsAllowed] = useState(false);
    const [totalPages, setTotalPages] = useState(1);
    const [isLoading, setIsLoading] = useState(true);
    const [activeOfferId, setActiveOfferId] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [reviewAction, setReviewAction] = useState<ReviewAction>(null);
    // Why it wasn't approved. Cleared when either dialog closes, so a
    // reason never carries over to the next one in the queue.
    const [decline, setDecline] = useState<Decline>(emptyDecline);
    // The offer being read in full, rather than scrolling past every
    // description in the queue.
    const [reading, setReading] = useState<Offer | null>(null);

    // Only the newest request may write to the page. Two controls used one
    // after the other each start a load, and the first answer can arrive
    // last — which is how the catalogue came to show "No offers found"
    // under a filter with plenty behind it.
    const latestRequest = useRef(0);


    // No arguments: every caller used to pass what it believed the filters
    // were, and the page's own first load believed "pending" for as long as
    // it took to answer. Now there is one description of what to show, and
    // it is the state.
    const loadOffers = useCallback(async (
        requestedSearch: string,
        requestedPage: number,
        requestedTab: Tab,
        requestedStatus: Status | "all",
    ) => {
        const requestId = ++latestRequest.current;

        setIsLoading(true);
        setErrorMessage("");

        const supabase = createClient();

        const from = (requestedPage - 1) * pageSize;
        const to = from + pageSize - 1;

        let query = supabase
            .from("offers")
            .select(
                `
          id,
          slug,
          title,
          category,
          discount,
          description,
          availability,
          expires_at,
          created_at,
          terms,
          image_url,
          max_redemptions,
          redemption_count,
          approval_status,
          businesses (
            id,
            name,
            approval_status
          )
        `,
                { count: "exact" },
            )
            .order(requestedTab === "changed" ? "materially_edited_at" : "created_at", {
                ascending: false,
                nullsFirst: false,
            })
            .range(from, to);

        if (requestedTab === "changed") {
            query = query.not("materially_edited_at", "is", null);
        } else if (requestedStatus !== "all") {
            query = query.eq("approval_status", requestedStatus);
        }

        if (requestedSearch.trim()) {
            const value = requestedSearch.trim();

            query = query.or(
                `title.ilike.%${value}%,category.ilike.%${value}%,discount.ilike.%${value}%`,
            );
        }

        const { data, error, count } = await query;

        // Answered a question the page has already moved on from.
        if (requestId !== latestRequest.current) {
            return;
        }

        if (error) {
            setErrorMessage(whatWentWrong(error, "an admin offer decision"));
        } else {
            setOffers((data ?? []) as Offer[]);
            setTotalPages(Math.max(1, Math.ceil((count ?? 0) / pageSize)));
        }

        setIsLoading(false);
    }, []);

    useEffect(() => {
        async function checkAccess() {
            const supabase = createClient();

            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (!user) {
                router.replace("/login");
                return;
            }

            const { data: isAdmin, error } = await supabase.rpc(
                "is_platform_admin",
            );

            if (error || !isAdmin) {
                router.replace("/dashboard");
                return;
            }

            setIsAllowed(true);
        }

        checkAccess();
    }, [router]);

    // One load, for whatever the page is currently asking to see.
    useEffect(() => {
        if (!isAllowed) return;

        void loadOffers(appliedSearch, page, tab, status);
    }, [isAllowed, appliedSearch, page, tab, status, refreshKey, loadOffers]);
    async function reviewOffer(
        offerId: string,
        decision: "approved" | "rejected" | "suspended",
        previous: Status,
    ) {
        const saying = decision === "approved" ? null : decision;

        if (saying && !declineReady("offer", saying, decline)) {
            setErrorMessage(
                saying === "suspended"
                    ? "Choose why it's coming down."
                    : "Choose why it wasn't approved.",
            );
            return;
        }

        setActiveOfferId(offerId);
        setErrorMessage("");

        const supabase = createClient();

        const { error } = await supabase.rpc("review_offer", {
            offer_id: offerId,
            decision,
            reason: saying ? decline.reason : null,
            note: saying ? decline.note.trim() : null,
        });

        if (error) {
            setErrorMessage(whatWentWrong(error, "an admin offer decision"));
            setActiveOfferId("");
            return;
        }

        if (decision === "approved") {
            // Followers are emailed once per offer, so a retry is harmless.
            await notifyFollowersOfApprovedOffer(offerId).catch((notifyError) =>
                console.error("Could not email followers", notifyError),
            );
        }

        await notifyBusinessOfOfferReview(offerId, decision, previous).catch((notifyError) =>
            console.error("Could not email the business", notifyError),
        );

        setReviewAction(null);
        setDecline(emptyDecline);
        setReading(null);
        setRefreshKey((key) => key + 1);
        setActiveOfferId("");
    }

    return (
        <div>
            <div>
                <header>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                        Offers
                    </h1>

                    <p className="mt-3 text-brand-ink/65">
                        {tab === "changed"
                            ? "Live offers rewritten after they went up, newest first. They are out there now — suspend one if it should not be."
                            : "Every offer on Promotello, newest first."}
                    </p>
                </header>

                <div className="mt-8 flex flex-wrap gap-2">
                    {([
                        ["changed", "Rewritten since going up"],
                        ["all", "All offers"],
                    ] as const).map(([key, label]) => (
                        <Button
                            key={key}
                            type="button"
                            variant={tab === key ? "ink" : "outline"}
                            onClick={() => {
                                setTab(key);
                                setPage(1);
                            }}
                        >
                            {label}
                        </Button>
                    ))}
                </div>

                {(
                <Card className="mt-4 border-brand-ink/10">
                    <CardContent className="p-6">
                        <form
                            onSubmit={(event: FormEvent<HTMLFormElement>) => {
                                event.preventDefault();
                                setPage(1);
                                setAppliedSearch(search);
                            }}
                            className="flex flex-col gap-3 sm:flex-row sm:items-end"
                        >
                            <div className="flex-1 space-y-2">
                                <Label htmlFor="search">Search offers</Label>

                                <Input
                                    id="search"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Offer title, category or discount"
                                />
                            </div>

                            {tab === "all" && (
                                <div className="space-y-2">
                                    <Label htmlFor="status">Status</Label>

                                    <NativeSelect
                                        id="status"
                                        value={status}
                                        onChange={(event) => {
                                            setStatus(event.target.value as Status | "all");
                                            setPage(1);
                                        }}
                                        className="sm:w-44"
                                    >
                                        <option value="all">Any status</option>
                                        {(Object.keys(statusLabels) as Status[]).map((key) => (
                                            <option key={key} value={key}>{statusLabels[key]}</option>
                                        ))}
                                    </NativeSelect>
                                </div>
                            )}

                            {/* The same height as the field it sits
                                beside, which it was not. */}
                            <Button variant="ink" type="submit" size="lg">
                                Search
                            </Button>
                        </form>
                    </CardContent>
                </Card>
                )}

                {errorMessage && (
                    <Alert kind="error" className="mt-8">
                        <AlertTitle>Unable to load offers</AlertTitle>
                        <AlertDescription>{errorMessage}</AlertDescription>
                    </Alert>
                )}

                {/* The changes queue: what the offer says now against what
                    it would say, so the job is reading four fields rather
                    than rereading a whole offer to find what moved. */}

                {(isLoading ? (
                    <div className="mt-10 space-y-4">
                        {[1, 2, 3].map((item) => (
                            <div key={item} className="rounded-xl border border-brand-ink/10 bg-white p-6">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="space-y-3">
                                        <Skeleton className="h-4 w-32 rounded-md" />
                                        <Skeleton className="h-7 w-64 rounded-md" />
                                        <Skeleton className="h-4 w-48 rounded-md" />
                                    </div>

                                    <Skeleton className="h-6 w-20 rounded-full" />
                                </div>

                                <div className="mt-6 flex gap-3">
                                    <Skeleton className="h-10 w-28 rounded-md" />
                                    <Skeleton className="h-10 w-28 rounded-md" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : offers.length === 0 ? (
                    <Alert kind="info" className="mt-10">
                        <AlertTitle>
                            {tab === "changed" ? "Nothing has been rewritten" : "No offers found"}
                        </AlertTitle>

                        <AlertDescription>
                            {tab === "changed"
                                ? "No live offer has had its words changed since it went up. Try All offers to look one up."
                                : "Nothing matched that search and status."}
                        </AlertDescription>
                    </Alert>
                ) : (
                    <>
                        {/* No photographs in the queue: a row is for deciding
                            which offer to open, and twenty pictures make that
                            a long scroll. The offer itself carries its photo. */}
                        <section
                            // The same table the businesses directory
                            // uses, for the same reason: a list where
                            // every row answers the same questions.
                            className="mt-7 overflow-hidden rounded-[20px] border border-[#E5DFD2] bg-white"
                        >
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[760px] border-collapse text-left">
                                    <thead>
                                        <tr className="border-b border-[#EEE9DD]">
                                            {["Offer", "Business", "Status", "Submitted", ""].map(
                                                (head) => (
                                                    <th
                                                        key={head || "more"}
                                                        scope="col"
                                                        className="px-4 py-3 text-[13px] font-semibold uppercase tracking-[1px] text-[#5C574E]"
                                                    >
                                                        {head || (
                                                            <span className="sr-only">More</span>
                                                        )}
                                                    </th>
                                                ),
                                            )}
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {offers.map((offer) => {
                                            const business = getBusiness(offer);
                                            const businessLive =
                                                business?.approval_status === "approved";
                                            const live =
                                                offer.approval_status === "approved";

                                            return (
                                                <tr
                                                    key={offer.id}
                                                    className="border-b border-[#EEE9DD] last:border-0"
                                                >
                                                    <td className="px-4 py-3">
                                                        <Link
                                                            href={`/admin/offers/${offer.id}`}
                                                            className="text-[15px] font-semibold underline"
                                                        >
                                                            {offer.title}
                                                        </Link>

                                                        <span className="mt-0.5 block text-[14px] text-[#5C574E]">
                                                            {offer.discount}
                                                        </span>
                                                    </td>

                                                    <td className="px-4 py-3 text-[15px] text-[#4A463E]">
                                                        {getBusinessName(offer)}
                                                    </td>

                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[13px] font-semibold ${
                                                                live
                                                                    ? "bg-brand-ink text-white"
                                                                    : "border border-[#E5DFD2]"
                                                            }`}
                                                        >
                                                            {offer.approval_status === "approved"
                                                                ? "Live"
                                                                : offer.approval_status ===
                                                                    "suspended"
                                                                  ? "Taken down"
                                                                  : offer.approval_status ===
                                                                      "rejected"
                                                                    ? "Not approved"
                                                                    : "Waiting"}
                                                        </span>
                                                    </td>

                                                    <td className="px-4 py-3 text-[15px] text-[#4A463E]">
                                                        {when(offer.created_at)}
                                                    </td>

                                                    <td className="px-4 py-3 text-right">
                                                        <OfferMenu
                                                            offer={offer}
                                                            businessLive={businessLive}
                                                            onRead={() => setReading(offer)}
                                                            onReview={setReviewAction}
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <nav className="mt-8 flex items-center justify-between">
                            {page > 1 ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setPage(page - 1);
                                    }}
                                >
                                    Previous
                                </Button>
                            ) : (
                                <span />
                            )}

                            <span className="text-sm text-brand-ink/70">
                                Page {page} of {totalPages}
                            </span>

                            {page < totalPages ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setPage(page + 1);
                                    }}
                                >
                                    Next
                                </Button>
                            ) : (
                                <span />
                            )}
                        </nav>
                    </>
                ))}
            </div>

            {/* The whole offer as the business submitted it, photo and all,
                without leaving the queue. */}
            <Dialog open={reading !== null} onOpenChange={(open) => !open && setReading(null)}>
                <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
                    {reading && (
                        <>
                            <DialogHeader>
                                <DialogTitle>{reading.title}</DialogTitle>

                                <DialogDescription>
                                    {getBusinessName(reading)} · {reading.category} · {reading.discount}
                                </DialogDescription>
                            </DialogHeader>

                            {storedImage(reading.image_url) && (
                                <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#E8E2D3]">
                                    <Image
                                        src={storedImage(reading.image_url)!}
                                        alt=""
                                        fill
                                        sizes="576px"
                                        className="object-cover"
                                    />
                                </div>
                            )}

                            <p className="leading-7 text-brand-ink/70">{reading.description}</p>

                            <dl className="space-y-2 text-sm">
                                {[
                                    ["Availability", reading.availability],
                                    ["Expires", when(reading.expires_at)],
                                    [
                                        "Limit",
                                        reading.max_redemptions
                                            ? `${reading.redemption_count} of ${reading.max_redemptions} claimed`
                                            : `${reading.redemption_count} claimed, no limit`,
                                    ],
                                    ["Terms", reading.terms],
                                ].map(([label, value]) => (
                                    <div key={label} className="flex flex-wrap gap-x-3">
                                        <dt className="text-brand-ink/65">{label}</dt>
                                        <dd className="flex-1 text-right font-medium">{value}</dd>
                                    </div>
                                ))}
                            </dl>

                            <Separator />

                            <DialogFooter>
                                <Button
                                    render={
                                        <Link
                                            href={`/offers/${reading.slug}`}
                                            target="_blank"
                                            rel="noreferrer"
                                        />
                                    }
                                    nativeButton={false}
                                    variant="outline"
                                >
                                    Preview the page
                                    <FiExternalLink aria-hidden="true" />
                                </Button>

                                <Button
                                    render={<Link href={`/admin/offers/${reading.id}`} />}
                                    nativeButton={false}
                                    variant="outline"
                                >
                                    Open everything we have
                                </Button>

                                {reading.approval_status === "pending" && (
                                    <Button variant="ink"
                                        type="button"
                                        disabled={getBusiness(reading)?.approval_status !== "approved"}
                                        onClick={() =>
                                            setReviewAction({
                                                offerId: reading.id,
                                                decision: "approved",
                                                previous: reading.approval_status,
                                            })
                                        }
                                    >
                                        Approve
                                    </Button>
                                )}
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog
                open={reviewAction !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setReviewAction(null);
                        setDecline(emptyDecline);
                    }
                }}
            >
                <DialogContent className="max-h-[85dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            {reviewAction?.decision === "suspended"
                                ? "Take this offer down?"
                                : reviewAction?.decision === "rejected"
                                    ? "Reject this offer?"
                                    : reviewAction?.previous === "suspended"
                                        ? "Put this offer back?"
                                        : "Approve this offer?"}
                        </DialogTitle>

                        <DialogDescription>
                            {reviewAction?.decision === "suspended"
                                ? "It comes off the site and the business is told why. Vouchers already claimed are not cancelled."
                                : reviewAction?.decision === "rejected"
                                    ? "It stays hidden from customers, and the business is told why."
                                    : reviewAction?.previous === "suspended"
                                        ? "It goes back on the site, and anything printed with its QR code works again."
                                        : "This offer will become eligible to appear publicly."}
                        </DialogDescription>
                    </DialogHeader>

                    {reviewAction && reviewAction.decision !== "approved" && (
                        <DeclineReason
                            of="offer"
                            action={reviewAction.decision}
                            value={decline}
                            onChange={setDecline}
                            disabled={activeOfferId !== ""}
                        />
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setReviewAction(null)}
                            disabled={activeOfferId !== ""}
                        >
                            Cancel
                        </Button>

                        <Button
                            type="button"
                            variant={
                                reviewAction?.decision === "approved"
                                    ? "ink"
                                    : "danger"
                            }
                            onClick={() => {
                                if (reviewAction) {
                                    reviewOffer(
                                        reviewAction.offerId,
                                        reviewAction.decision,
                                        reviewAction.previous,
                                    );
                                }
                            }}
                            disabled={
                                activeOfferId !== ""
                                || (reviewAction !== null
                                    && reviewAction.decision !== "approved"
                                    && !declineReady("offer", reviewAction.decision, decline))
                            }
                        >
                            {activeOfferId !== ""
                                ? "Saving…"
                                : reviewAction?.decision === "suspended"
                                    ? "Take it down"
                                    : reviewAction?.decision === "rejected"
                                        ? "Reject offer"
                                        : reviewAction?.previous === "suspended"
                                            ? "Put it back"
                                            : "Approve offer"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

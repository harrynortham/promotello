"use client";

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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { isOfferKind, offerKind } from "@/lib/offer-kinds";

import {
    notifyBusinessOfOfferEditReview,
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

// Turning a change down is a decision like any other, so it is asked
// the same way: a reason, and the dialog won't send without one.
type EditAction = {
    editId: string;
    decision: "approved" | "rejected";
} | null;

// A change to a live offer, waiting to be read. The offer beside it is
// what customers are seeing meanwhile.
type OfferEdit = {
    id: string;
    title: string;
    description: string;
    discount: string;
    terms: string;
    kind: string;
    submitted_at: string;
    offers:
    | {
        id: string;
        title: string;
        description: string;
        discount: string;
        terms: string;
        kind: string;
        slug: string;
        businesses: Business | Business[] | null;
    }
    | null;
};

type Tab = "pending" | "edits" | "all";

// The type in the words the picker uses, so the diff reads the way the
// business chose it rather than as a column value.
function kindLabel(kind: string) {
    return isOfferKind(kind) ? offerKind(kind).label : kind;
}

const statusLabels: Record<Status, string> = {
    pending: "Waiting",
    approved: "Live",
    rejected: "Rejected",
    suspended: "Suspended",
};

const statusStyles: Record<Status, string> = {
    pending: "bg-amber-100 text-amber-800 hover:bg-amber-100",
    approved: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
    rejected: "bg-red-100 text-red-800 hover:bg-red-100",
    suspended: "bg-red-100 text-red-800 hover:bg-red-100",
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

export default function AdminOffersPage() {
    const router = useRouter();

    const [offers, setOffers] = useState<Offer[]>([]);
    // Waiting is the queue, in the order they arrived. Everything else is
    // the catalogue, newest first, for looking an offer up.
    const [tab, setTab] = useState<Tab>("pending");
    const [edits, setEdits] = useState<OfferEdit[]>([]);
    const [activeEditId, setActiveEditId] = useState("");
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
    const [editAction, setEditAction] = useState<EditAction>(null);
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

    const loadEdits = useCallback(async (requestId: number) => {
        setIsLoading(true);
        setErrorMessage("");

        const { data, error } = await createClient()
            .from("offer_edits")
            .select(
                `
          id,
          title,
          description,
          discount,
          terms,
          kind,
          submitted_at,
          offers (
            id, title, description, discount, terms, kind, slug,
            businesses ( id, name, approval_status )
          )
        `,
            )
            .is("decided_at", null)
            .order("submitted_at", { ascending: true });

        if (requestId !== latestRequest.current) {
            return;
        }

        if (error) {
            setErrorMessage(error.message);
        } else {
            setEdits((data ?? []) as unknown as OfferEdit[]);
            setTotalPages(1);
        }

        setIsLoading(false);
    }, []);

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

        if (requestedTab === "edits") {
            await loadEdits(requestId);
            return;
        }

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
            .order("created_at", { ascending: requestedTab === "pending" })
            .range(from, to);

        if (requestedTab === "pending") {
            query = query.eq("approval_status", "pending");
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
            setErrorMessage(error.message);
        } else {
            setOffers((data ?? []) as Offer[]);
            setTotalPages(Math.max(1, Math.ceil((count ?? 0) / pageSize)));
        }

        setIsLoading(false);
    }, [loadEdits]);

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

    async function reviewEdit(editId: string, decision: "approved" | "rejected") {
        if (decision === "rejected" && !declineReady("offer", "rejected", decline)) {
            setErrorMessage("Choose why the new wording wasn't approved.");
            return;
        }

        setActiveEditId(editId);
        setErrorMessage("");

        const { error } = await createClient().rpc("apply_offer_edit", {
            edit_id: editId,
            decision,
            reason: decision === "rejected" ? decline.reason : null,
            note: decision === "rejected" ? decline.note.trim() : null,
        });

        if (error) {
            setErrorMessage(error.message);
            setActiveEditId("");
            return;
        }

        await notifyBusinessOfOfferEditReview(editId, decision).catch((notifyError) =>
            console.error("Could not email the business", notifyError),
        );

        setEditAction(null);
        setDecline(emptyDecline);
        setRefreshKey((key) => key + 1);
        setActiveEditId("");
    }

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
            setErrorMessage(error.message);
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
                        {tab === "pending"
                            ? "Offers waiting for review, oldest first."
                            : tab === "edits"
                                ? "Changes to offers that are live now. The old wording stays on the site until you answer."
                                : "Every offer on Promotello, newest first."}
                    </p>
                </header>

                <div className="mt-8 flex flex-wrap gap-2">
                    {([
                        ["pending", "Waiting for review"],
                        ["edits", "Changes to live offers"],
                        ["all", "All offers"],
                    ] as const).map(([key, label]) => (
                        <Button
                            key={key}
                            type="button"
                            variant={tab === key ? "default" : "outline"}
                            onClick={() => {
                                setTab(key);
                                setPage(1);
                            }}
                        >
                            {label}
                        </Button>
                    ))}
                </div>

                {tab !== "edits" && (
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
                            <Button type="submit" size="lg" className="h-12 px-6">
                                Search
                            </Button>
                        </form>
                    </CardContent>
                </Card>
                )}

                {errorMessage && (
                    <Alert variant="destructive" className="mt-8">
                        <AlertTitle>Unable to load offers</AlertTitle>
                        <AlertDescription>{errorMessage}</AlertDescription>
                    </Alert>
                )}

                {/* The changes queue: what the offer says now against what
                    it would say, so the job is reading four fields rather
                    than rereading a whole offer to find what moved. */}
                {tab === "edits" && !isLoading && (
                    edits.length === 0 ? (
                        <Alert className="mt-10 border-brand-ink/10 bg-white">
                            <AlertTitle>No changes waiting</AlertTitle>

                            <AlertDescription>
                                Nothing has been rewritten since you last looked.
                            </AlertDescription>
                        </Alert>
                    ) : (
                        <section className="mt-10 space-y-4">
                            {edits.map((edit) => {
                                const live = edit.offers;
                                const business = live
                                    ? (Array.isArray(live.businesses) ? live.businesses[0] : live.businesses)
                                    : null;

                                const fields: [string, string, string][] = live
                                    ? [
                                        ["Type", kindLabel(live.kind), kindLabel(edit.kind)],
                                        ["Headline", live.discount, edit.discount],
                                        ["Title", live.title, edit.title],
                                        ["Description", live.description, edit.description],
                                        ["Terms", live.terms, edit.terms],
                                    ]
                                    : [];

                                return (
                                    <Card key={edit.id} className="border-brand-ink/10 shadow-sm">
                                        <CardHeader>
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium text-brand-accent-text">
                                                        {business?.name ?? "Unknown business"}
                                                    </p>

                                                    <CardTitle className="mt-1 text-xl">
                                                        {live?.title ?? "Offer"}
                                                    </CardTitle>

                                                    <p className="mt-2 text-sm text-brand-ink/70">
                                                        Sent {when(edit.submitted_at)} · still live with the old wording
                                                    </p>
                                                </div>

                                                <Badge className="w-fit bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                                                    Live
                                                </Badge>
                                            </div>
                                        </CardHeader>

                                        <CardContent>
                                            <dl className="space-y-4">
                                                {fields.map(([label, before, after]) => (
                                                    <div key={label}>
                                                        <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-ink/55">
                                                            {label}
                                                        </dt>

                                                        <dd className="mt-1 grid gap-2 sm:grid-cols-2">
                                                            <p
                                                                className={`rounded-lg px-3 py-2 text-sm ${before === after ? "bg-brand-ink/[0.03] text-brand-ink/55" : "bg-red-50 text-brand-ink/75 line-through decoration-red-300"}`}
                                                            >
                                                                {before}
                                                            </p>

                                                            <p
                                                                className={`rounded-lg px-3 py-2 text-sm ${before === after ? "bg-brand-ink/[0.03] text-brand-ink/55" : "bg-emerald-50 font-medium"}`}
                                                            >
                                                                {after}
                                                            </p>
                                                        </dd>
                                                    </div>
                                                ))}
                                            </dl>

                                            <Separator className="my-6" />

                                            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                                                <Button
                                                    type="button"
                                                    disabled={activeEditId === edit.id}
                                                    onClick={() => reviewEdit(edit.id, "approved")}
                                                >
                                                    {activeEditId === edit.id ? "Saving…" : "Approve the change"}
                                                </Button>

                                                <Button
                                                    type="button"
                                                    variant="destructive"
                                                    disabled={activeEditId === edit.id}
                                                    onClick={() =>
                                                        setEditAction({
                                                            editId: edit.id,
                                                            decision: "rejected",
                                                        })
                                                    }
                                                >
                                                    Keep the old wording
                                                </Button>

                                                {live && (
                                                    <Button
                                                        render={<Link href={`/admin/offers/${live.id}`} />}
                                                        nativeButton={false}
                                                        variant="outline"
                                                    >
                                                        Open
                                                    </Button>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </section>
                    )
                )}

                {tab !== "edits" && (isLoading ? (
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
                    <Alert className="mt-10 border-brand-ink/10 bg-white">
                        <AlertTitle>
                            {tab === "pending" ? "No offers need review" : "No offers found"}
                        </AlertTitle>

                        <AlertDescription>
                            {tab === "pending"
                                ? "Nothing is waiting. Try All offers to look one up."
                                : "Nothing matched that search and status."}
                        </AlertDescription>
                    </Alert>
                ) : (
                    <>
                        {/* No photographs in the queue: a row is for deciding
                            which offer to open, and twenty pictures make that
                            a long scroll. The offer itself carries its photo. */}
                        <section className="mt-10 space-y-4">
                            {offers.map((offer) => {
                                const business = getBusiness(offer);
                                const businessLive = business?.approval_status === "approved";

                                return (
                                    <Card key={offer.id} className="border-brand-ink/10 shadow-sm">
                                        <CardHeader>
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium text-brand-accent-text">
                                                        {getBusinessName(offer)}
                                                    </p>

                                                    <CardTitle className="mt-1 text-xl">
                                                        {offer.title}
                                                    </CardTitle>

                                                    <p className="mt-2 text-sm text-brand-ink/70">
                                                        {offer.discount} · {offer.category} · submitted{" "}
                                                        {when(offer.created_at)}
                                                    </p>
                                                </div>

                                                <Badge className={`w-fit ${statusStyles[offer.approval_status]}`}>
                                                    {statusLabels[offer.approval_status]}
                                                </Badge>
                                            </div>
                                        </CardHeader>

                                        <CardContent>
                                            {!businessLive && (
                                                <Alert className="mb-5 border-amber-200 bg-amber-50">
                                                    <AlertTitle>Approve the business first</AlertTitle>

                                                    <AlertDescription>
                                                        {getBusinessName(offer)} is{" "}
                                                        {business?.approval_status ?? "not approved"}. An offer
                                                        stays invisible to customers until its business is
                                                        live, so it is reviewed after the business, not
                                                        before.{" "}
                                                        {business && (
                                                            <Link
                                                                href={`/admin/businesses/${business.id}`}
                                                                className="font-medium text-brand-accent-text"
                                                            >
                                                                Open the business
                                                            </Link>
                                                        )}
                                                    </AlertDescription>
                                                </Alert>
                                            )}

                                            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => setReading(offer)}
                                                >
                                                    View offer
                                                </Button>

                                                <Button
                                                    render={<Link href={`/admin/offers/${offer.id}`} />}
                                                    nativeButton={false}
                                                    variant="outline"
                                                >
                                                    Open
                                                </Button>

                                                {offer.approval_status === "pending" && (
                                                    <>
                                                        <Button
                                                            type="button"
                                                            disabled={activeOfferId === offer.id || !businessLive}
                                                            onClick={() =>
                                                                setReviewAction({
                                                                    offerId: offer.id,
                                                                    decision: "approved",
                                                                    previous: offer.approval_status,
                                                                })
                                                            }
                                                        >
                                                            Approve
                                                        </Button>

                                                        {/* Rejecting stays open whatever the
                                                            business's status. */}
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            disabled={activeOfferId === offer.id}
                                                            onClick={() =>
                                                                setReviewAction({
                                                                    offerId: offer.id,
                                                                    decision: "rejected",
                                                                    previous: offer.approval_status,
                                                                })
                                                            }
                                                        >
                                                            Reject
                                                        </Button>
                                                    </>
                                                )}

                                                {/* Taking a live offer down, and putting it
                                                    back. Suspension used to be reachable only
                                                    by hand in SQL, so it happened without
                                                    anybody being told. */}
                                                {offer.approval_status === "approved" && (
                                                    <Button
                                                        type="button"
                                                        variant="destructive"
                                                        disabled={activeOfferId === offer.id}
                                                        onClick={() =>
                                                            setReviewAction({
                                                                offerId: offer.id,
                                                                decision: "suspended",
                                                                previous: offer.approval_status,
                                                            })
                                                        }
                                                    >
                                                        Take it down
                                                    </Button>
                                                )}

                                                {offer.approval_status === "suspended" && (
                                                    <Button
                                                        type="button"
                                                        disabled={activeOfferId === offer.id || !businessLive}
                                                        onClick={() =>
                                                            setReviewAction({
                                                                offerId: offer.id,
                                                                decision: "approved",
                                                                previous: offer.approval_status,
                                                            })
                                                        }
                                                    >
                                                        Put it back
                                                    </Button>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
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
                                <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#FFF4E8]">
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
                                    <Button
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
                                    ? "default"
                                    : "destructive"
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

            {/* Turning down a change to a live offer. The offer itself
                stays up either way, which is the part the business is
                told first — this says what was wrong with the words. */}
            <Dialog
                open={editAction !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setEditAction(null);
                        setDecline(emptyDecline);
                    }
                }}
            >
                <DialogContent className="max-h-[85dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Keep the old wording?</DialogTitle>

                        <DialogDescription>
                            The offer stays live exactly as it is. The business
                            is told what we couldn&apos;t approve in the new
                            version.
                        </DialogDescription>
                    </DialogHeader>

                    <DeclineReason
                        of="offer"
                        action="rejected"
                        value={decline}
                        onChange={setDecline}
                        disabled={activeEditId !== ""}
                    />

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setEditAction(null)}
                            disabled={activeEditId !== ""}
                        >
                            Cancel
                        </Button>

                        <Button
                            type="button"
                            variant="destructive"
                            onClick={() => {
                                if (editAction) {
                                    reviewEdit(editAction.editId, editAction.decision);
                                }
                            }}
                            disabled={
                                activeEditId !== "" || !declineReady("offer", "rejected", decline)
                            }
                        >
                            {activeEditId !== "" ? "Saving…" : "Keep the old wording"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

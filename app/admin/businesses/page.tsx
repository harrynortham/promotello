"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiExternalLink } from "react-icons/fi";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/utils/supabase/client";

import {
    DeclineReason,
    declineReady,
    emptyDecline,
    type Decline,
} from "@/components/decline-reason";

import { deleteBusinessCompletely, notifyBusinessReviewed } from "./actions";

type Business = {
    id: string;
    slug: string;
    name: string;
    category: string;
    description: string | null;
    website_url: string | null;
    contact_email: string | null;
    approval_status: "pending" | "approved" | "rejected" | "suspended";
    review_requested_at: string | null;
    // Null means it went live without anybody here reading it.
    checked_at?: string | null;
    closed_at: string | null;
    created_at: string;
    business_locations:
    | {
        name: string;
        address_line_1: string;
        address_line_2: string | null;
        city: string;
        region: string | null;
        postal_code: string | null;
        country_code: string;
    }[]
    | null;
};

type Status = "pending" | "approved" | "rejected" | "suspended";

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

type ReviewAction = {
    businessId: string;
    decision: "approved" | "rejected" | "suspended";
    // What it is coming from. "Approve" on a suspended business is a
    // restoration, and reads nothing like a first approval.
    previous: Status;
} | null;

const pageSize = 25;

export default function AdminBusinessesPage() {
    const router = useRouter();

    const [businesses, setBusinesses] = useState<Business[]>([]);
    // The first tab is no longer a gate. A finished page publishes
    // itself (20270409090000), so this is the pages that went live
    // without anybody here reading them yet, oldest first. Everything
    // else is the directory, newest first, for looking something up.
    const [hideSamples, setHideSamples] = useState(true);
    const [status, setStatus] = useState<Status | "all">("approved");
    // What is typed, and what the list is filtered by: the box changes on
    // every keystroke, the query on submit.
    const [search, setSearch] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [page, setPage] = useState(1);
    // Bumped to ask for the same filters again, after a decision.
    const [refreshKey, setRefreshKey] = useState(0);
    const [isAllowed, setIsAllowed] = useState(false);
    const [totalPages, setTotalPages] = useState(1);
    const [isLoading, setIsLoading] = useState(true);
    const [activeBusinessId, setActiveBusinessId] = useState("");
    // Deleting is not a review decision, so it has its own dialog and
    // its own state: the business, the name typed back, and what went
    // wrong if it did.
    const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
    const [typedName, setTypedName] = useState("");
    const [deleteProblem, setDeleteProblem] = useState("");
    const [deleting, setDeleting] = useState(false);
    // Edits a business made to its own page after we approved it. They
    // are already live; this is how many nobody has read yet.
    // Businesses still describing themselves in their own words,
    // because the list had nothing for them.
    const [withoutCategory, setWithoutCategory] = useState(0);
    const [errorMessage, setErrorMessage] = useState("");
    const [reviewAction, setReviewAction] =
        useState<ReviewAction>(null);
    // Why it wasn't approved. Cleared whenever the dialog closes, so a
    // reason never carries over to the next business in the queue.
    const [decline, setDecline] = useState<Decline>(emptyDecline);

    // Only the newest request may write to the page, and the state is the
    // only description of what to show: see the same change in
    // app/admin/offers/page.tsx for what this is fixing.
    const latestRequest = useRef(0);

    const loadBusinesses = useCallback(async (
        requestedSearch: string,
        requestedPage: number,
        requestedHideSamples: boolean,
        requestedStatus: Status | "all",
    ) => {
        const requestId = ++latestRequest.current;

        setIsLoading(true);
        setErrorMessage("");

        const supabase = createClient();

        const from = (requestedPage - 1) * pageSize;
        const to = from + pageSize - 1;

        let query = supabase
            .from("businesses")
            .select(
                `
          id,
          slug,
          name,
          category,
          description,
          website_url,
          contact_email,
          approval_status,
          review_requested_at,
          checked_at,
          closed_at,
          created_at,
          business_locations (
            name,
            address_line_1,
            address_line_2,
            city,
            region,
            postal_code,
            country_code
          )
        `,
                { count: "exact" },
            )
            .order("created_at", { ascending: false })
            .range(from, to);

        if (requestedStatus !== "all") {
            query = query.eq("approval_status", requestedStatus);
        }

        // Samples are ours, and there are nineteen of them: they bury
        // the real places unless you ask for them.
        if (requestedHideSamples) {
            query = query.eq("is_sample", false);
        }

        if (requestedSearch.trim()) {
            const value = requestedSearch.trim();

            query = query.or(
                `name.ilike.%${value}%,category.ilike.%${value}%`,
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
            setBusinesses((data ?? []) as Business[]);
            setTotalPages(Math.max(1, Math.ceil((count ?? 0) / pageSize)));
        }

        setIsLoading(false);
    }, [])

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

    // How many edits to an approved page nobody has read. The page
    // itself is already changed; this is only the prompt to look.
    useEffect(() => {
        if (!isAllowed) return;

        const supabase = createClient();

        void supabase
            .rpc("businesses_without_a_category")
            .then(({ data }) => setWithoutCategory((data ?? []).length));
    }, [isAllowed, refreshKey]);

    // One load, for whatever the page is currently asking to see.
    useEffect(() => {
        if (!isAllowed) return;

        async function run() {
            await loadBusinesses(appliedSearch, page, hideSamples, status);
        }

        void run();
    }, [isAllowed, appliedSearch, page, hideSamples, status, refreshKey, loadBusinesses]);

    async function reviewBusiness(
        businessId: string,
        decision: "approved" | "rejected" | "suspended",
        previous: Status,
    ) {
        // A decline or a suspension carries its reason into the row, so
        // the email, the notification and their dashboard all read the
        // same words.
        const saying = decision === "approved" ? null : decision;

        if (saying && !declineReady("business", saying, decline)) {
            setErrorMessage(
                saying === "suspended"
                    ? "Choose why it's coming down."
                    : "Choose why it wasn't approved.",
            );
            return;
        }

        setActiveBusinessId(businessId);
        setErrorMessage("");

        const supabase = createClient();

        const { error } = await supabase.rpc("review_business", {
            business_id: businessId,
            decision,
            reason: saying ? decline.reason : null,
            note: saying ? decline.note.trim() : null,
        });

        if (error) {
            setErrorMessage(error.message);
            setActiveBusinessId("");
            return;
        }

        await notifyBusinessReviewed(businessId, decision, previous).catch((notifyError) =>
            console.error("Could not email the business", notifyError),
        );

        setReviewAction(null);
        setDecline(emptyDecline);
        setRefreshKey((key) => key + 1);
        setActiveBusinessId("");
    }

    return (
        <div>
            <div>

                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="font-heading text-[44px] font-extrabold leading-none tracking-[-1.2px]">
                            Businesses
                        </h1>

                        <p className="mt-2 max-w-2xl text-[16px] text-[#4A463E]">
                            Every place on Promotello. The new ones worth a look are in To
                            read.
                        </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2.5">
                        {withoutCategory > 0 && (
                            <Link
                                href="/admin/businesses/categories"
                                className="inline-flex min-h-11 items-center rounded-xl border-[1.5px] border-brand-ink bg-white px-4 text-[15px] font-semibold"
                            >
                                {withoutCategory} without a category
                            </Link>
                        )}

                        <Link
                            href="/business/setup/new"
                            className="inline-flex min-h-11 items-center rounded-xl bg-brand-ink px-4 text-[15px] font-semibold text-white"
                        >
                            Set one up for an owner
                        </Link>
                    </div>
                </header>

                {/* Status, not a queue: reviewing lives in To read
                    now. "Not asked yet" is a page still being set up,
                    which never reached us rather than failing here. */}
                <div className="mt-7 flex flex-wrap gap-2">
                    {(
                        [
                            ["approved", "Live"],
                            ["pending", "Not asked yet"],
                            ["suspended", "Taken down"],
                            ["all", "All"],
                        ] as const
                    ).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            aria-current={status === key ? "page" : undefined}
                            onClick={() => {
                                setStatus(key);
                                setPage(1);
                            }}
                            className={`inline-flex min-h-11 items-center rounded-xl px-4 text-[15px] font-semibold ${
                                status === key
                                    ? "bg-brand-ink text-white"
                                    : "border-[1.5px] border-brand-ink bg-white"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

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
                                <Label htmlFor="search">Search businesses</Label>

                                <Input
                                    id="search"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Business name or category"
                                />
                            </div>

                            <label className="flex min-h-11 shrink-0 items-center gap-2.5 text-[15px] font-semibold">
                                <input
                                    type="checkbox"
                                    checked={hideSamples}
                                    onChange={(event) => {
                                        setHideSamples(event.target.checked);
                                        setPage(1);
                                    }}
                                    className="size-4"
                                />
                                Hide samples
                            </label>


                            {/* The same height as the field it sits
                                beside, which it was not. */}
                            <Button type="submit" size="lg" className="h-12 px-6">
                                Search
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {errorMessage && (
                    <Alert kind="error" className="mt-8">
                        <AlertTitle>Unable to load businesses</AlertTitle>
                        <AlertDescription>{errorMessage}</AlertDescription>
                    </Alert>
                )}

                {isLoading ? (
                    <div className="mt-10 space-y-6">
                        {[1, 2, 3].map((item) => (
                            <div
                                key={item}
                                className="rounded-xl border border-brand-ink/10 bg-white p-6 sm:p-8"
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="space-y-3">
                                        <Skeleton className="h-4 w-32 rounded-md" />
                                        <Skeleton className="h-8 w-64 rounded-md" />
                                    </div>

                                    <Skeleton className="h-6 w-24 rounded-full" />
                                </div>

                                <Skeleton className="mt-6 h-16 w-full rounded-md" />

                                <div className="mt-5 space-y-2">
                                    <Skeleton className="h-4 w-56 rounded-md" />
                                    <Skeleton className="h-4 w-72 rounded-md" />
                                    <Skeleton className="h-4 w-80 rounded-md" />
                                </div>

                                <div className="mt-7 flex gap-3">
                                    <Skeleton className="h-10 w-36 rounded-md" />
                                    <Skeleton className="h-10 w-36 rounded-md" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : businesses.length === 0 ? (
                    <Alert kind="info" className="mt-10">
                        <AlertTitle>
                            {"No businesses found"}
                        </AlertTitle>

                        <AlertDescription>
                            {hideSamples
                                ? "Nothing matched. Samples are hidden — untick that to include ours."
                                : "Nothing matched that search and status."}
                        </AlertDescription>
                    </Alert>
                ) : (
                    <>
                        <section className="mt-10 space-y-6">
                            {businesses.map((business) => {
                                const location = business.business_locations?.[0];

                                const address = location
                                    ? [
                                        location.address_line_1,
                                        location.address_line_2,
                                        location.city,
                                        location.region,
                                        location.postal_code,
                                        location.country_code,
                                    ]
                                        .filter(Boolean)
                                        .join(", ")
                                    : null;

                                return (
                                    <Card
                                        key={business.id}
                                        className={`border-brand-ink/10 shadow-sm ${business.closed_at ? "bg-brand-ink/[0.02] opacity-70" : ""}`}
                                    >
                                        <CardHeader>
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                <div>
                                                    <p className="text-sm font-medium text-brand-accent-text">
                                                        {business.category}
                                                    </p>

                                                    <CardTitle className="mt-1 text-2xl">
                                                        {business.name}
                                                    </CardTitle>
                                                </div>

                                                <div className="flex w-fit flex-wrap gap-2">
                                                    <Badge className={`w-fit ${statusStyles[business.approval_status]}`}>
                                                        {statusLabels[business.approval_status]}
                                                    </Badge>

                                                    {business.closed_at ? (
                                                        <Badge variant="outline" className="w-fit text-brand-ink/55">
                                                            Closed
                                                        </Badge>
                                                    ) : (
                                                        business.approval_status === "pending" &&
                                                        !business.review_requested_at && (
                                                            <Badge variant="outline" className="w-fit">
                                                                Not sent for review
                                                            </Badge>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                        </CardHeader>

                                        <CardContent>
                                            {business.description && (
                                                <p className="leading-7 text-brand-ink/65">
                                                    {business.description}
                                                </p>
                                            )}

                                            <div className="mt-5 space-y-2 text-sm text-brand-ink/70">
                                                {business.contact_email && (
                                                    <p>Contact: {business.contact_email}</p>
                                                )}

                                                {business.website_url && (
                                                    <p>Website: {business.website_url}</p>
                                                )}

                                                {address && <p>Location: {address}</p>}
                                            </div>

                                            <Separator className="my-6" />

                                            <div className="flex flex-col gap-3 sm:flex-row">
                                                <Button
                                                    render={<Link href={`/admin/businesses/${business.id}`} />}
                                                    nativeButton={false}
                                                    variant="outline"
                                                >
                                                    Open
                                                </Button>

                                                {/* The page as it will look, before saying yes to
                                                    it. A pending business is readable by an admin,
                                                    and shows itself as a preview. */}
                                                <Button
                                                    render={
                                                        <Link
                                                            href={`/businesses/${business.slug}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                        />
                                                    }
                                                    nativeButton={false}
                                                    variant="outline"
                                                >
                                                    View full profile
                                                    <FiExternalLink aria-hidden="true" />
                                                </Button>

                                                {business.approval_status === "pending" && (
                                                    <>
                                                        <Button
                                                            type="button"
                                                            disabled={activeBusinessId === business.id}
                                                            onClick={() =>
                                                                setReviewAction({
                                                                    businessId: business.id,
                                                                    decision: "approved",
                                                                    previous: business.approval_status,
                                                                })
                                                            }
                                                        >
                                                            Approve business
                                                        </Button>

                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            disabled={activeBusinessId === business.id}
                                                            onClick={() =>
                                                                setReviewAction({
                                                                    businessId: business.id,
                                                                    decision: "rejected",
                                                                    previous: business.approval_status,
                                                                })
                                                            }
                                                        >
                                                            Reject business
                                                        </Button>
                                                    </>
                                                )}

                                                {/* Taking a live business down, and putting it
                                                    back. Suspension used to be reachable only by
                                                    hand in SQL, which meant it happened without
                                                    anybody being told. */}
                                                {business.approval_status === "approved" && (
                                                    <Button
                                                        type="button"
                                                        variant="destructive"
                                                        disabled={activeBusinessId === business.id}
                                                        onClick={() =>
                                                            setReviewAction({
                                                                businessId: business.id,
                                                                decision: "suspended",
                                                                previous: business.approval_status,
                                                            })
                                                        }
                                                    >
                                                        Take it down
                                                    </Button>
                                                )}

                                                {business.approval_status === "suspended" && (
                                                    <Button
                                                        type="button"
                                                        disabled={activeBusinessId === business.id}
                                                        onClick={() =>
                                                            setReviewAction({
                                                                businessId: business.id,
                                                                decision: "approved",
                                                                previous: business.approval_status,
                                                            })
                                                        }
                                                    >
                                                        Put it back
                                                    </Button>
                                                )}

                                                {/* Last, and a link rather than a button: it is
                                                    not a review decision and should not sit
                                                    beside them looking like one. */}
                                                <button
                                                    type="button"
                                                    disabled={activeBusinessId === business.id}
                                                    onClick={() => {
                                                        setDeleteTarget({ id: business.id, name: business.name });
                                                        setTypedName("");
                                                        setDeleteProblem("");
                                                    }}
                                                    className="ml-auto text-sm font-medium text-red-700 underline-offset-4 hover:underline disabled:opacity-50"
                                                >
                                                    Delete for good
                                                </button>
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
                )}
            </div>

            <Dialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open && !deleting) {
                        setDeleteTarget(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete {deleteTarget?.name} for good?</DialogTitle>
                        <DialogDescription>
                            This cannot be undone. Their page, offers, posters, photos, team and
                            every voucher and stamp card their customers are holding go with it.
                            Any subscription is cancelled at Stripe first.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2">
                        <Label htmlFor="confirm-name">
                            Type <strong>{deleteTarget?.name}</strong> to confirm
                        </Label>
                        <Input
                            id="confirm-name"
                            value={typedName}
                            autoComplete="off"
                            disabled={deleting}
                            onChange={(event) => setTypedName(event.target.value)}
                        />
                    </div>

                    {deleteProblem && (
                        <Alert kind="error"><AlertDescription>{deleteProblem}</AlertDescription></Alert>
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={deleting}
                            onClick={() => setDeleteTarget(null)}
                        >
                            Keep it
                        </Button>

                        <Button
                            type="button"
                            variant="destructive"
                            // Checked again on the server, where it counts.
                            disabled={deleting || typedName.trim() !== deleteTarget?.name}
                            onClick={async () => {
                                if (!deleteTarget) return;

                                setDeleting(true);
                                setDeleteProblem("");

                                const result = await deleteBusinessCompletely(
                                    deleteTarget.id,
                                    typedName.trim(),
                                );

                                setDeleting(false);

                                if (result.error) {
                                    setDeleteProblem(result.error);
                                    return;
                                }

                                setDeleteTarget(null);
                                setRefreshKey((key) => key + 1);
                            }}
                        >
                            {deleting ? "Deleting…" : "Delete for good"}
                        </Button>
                    </DialogFooter>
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
                                ? "Take this business down?"
                                : reviewAction?.decision === "rejected"
                                    ? "Reject this business?"
                                    : reviewAction?.previous === "suspended"
                                        ? "Put this business back?"
                                        : "Approve this business?"}
                        </DialogTitle>

                        <DialogDescription>
                            {reviewAction?.decision === "suspended"
                                ? "It comes off the directory with its offers, and its owners are told why. Nothing is deleted."
                                : reviewAction?.decision === "rejected"
                                    ? "It stays hidden from customers, and its owners are told why."
                                    : reviewAction?.previous === "suspended"
                                        ? "It goes back on the directory with the offers that were live before, and its owners are told."
                                        : "This business will be eligible to appear publicly."}
                        </DialogDescription>
                    </DialogHeader>

                    {reviewAction && reviewAction.decision !== "approved" && (
                        <DeclineReason
                            of="business"
                            action={reviewAction.decision}
                            value={decline}
                            onChange={setDecline}
                            disabled={activeBusinessId !== ""}
                        />
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setReviewAction(null)}
                            disabled={activeBusinessId !== ""}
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
                            disabled={
                                activeBusinessId !== ""
                                || (reviewAction !== null
                                    && reviewAction.decision !== "approved"
                                    && !declineReady("business", reviewAction.decision, decline))
                            }
                            onClick={() => {
                                if (reviewAction) {
                                    reviewBusiness(
                                        reviewAction.businessId,
                                        reviewAction.decision,
                                        reviewAction.previous,
                                    );
                                }
                            }}
                        >
                            {activeBusinessId !== ""
                                ? "Saving…"
                                : reviewAction?.decision === "suspended"
                                    ? "Take it down"
                                    : reviewAction?.decision === "rejected"
                                        ? "Reject business"
                                        : reviewAction?.previous === "suspended"
                                            ? "Put it back"
                                            : "Approve business"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
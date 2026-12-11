import { nativeSelectClassName } from "@/components/category-select";
import { SELECT, WithChevron } from "@/components/dark-field";
import { Button } from "@/components/ui/button";
import { pointQrCode } from "./actions";

// Re-aim a code that is already printed. No client state: a native select
// and a submit, so it works before the page has finished hydrating — which
// is the point, since this is the repair path for a poster that is out in
// the world right now.

type OfferOption = {
    id: string;
    title: string;
    approval_status: string;
};

export function PointQrCode({
    businessId,
    codeId,
    offers,
    stampCard,
}: {
    businessId: string;
    codeId: string;
    offers: OfferOption[];
    stampCard: { id: string; name: string } | null;
}) {
    const selectId = `point-${codeId}`;

    return (
        <form action={pointQrCode} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
            <input type="hidden" name="businessId" value={businessId} />
            <input type="hidden" name="codeId" value={codeId} />
            {stampCard && <input type="hidden" name="stampCardProgramId" value={stampCard.id} />}

            <div className="min-w-0 flex-1 space-y-1.5">
                <label htmlFor={selectId} className="text-xs font-medium text-brand-ink/70">
                    Point this poster at
                </label>

                <WithChevron>
                <select
                    id={selectId}
                    name="target"
                    defaultValue="business"
                    className={SELECT}
                >
                    <option value="business">Your business profile page</option>
                    {stampCard && <option value="stamp_card">Stamp card: {stampCard.name}</option>}
                    {offers.map((offer) => {
                        const waiting = offer.approval_status === "pending";

                        return (
                            <option key={offer.id} value={offer.id} disabled={waiting}>
                                Offer: {offer.title}
                                {waiting ? " — waiting for approval" : ""}
                            </option>
                        );
                    })}
                </select>
                </WithChevron>
            </div>

            <Button type="submit" size="sm" variant="onInk" className="shrink-0">
                Point it there
            </Button>
        </form>
    );
}

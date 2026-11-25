import Image from "next/image";
import Link from "next/link";
import { FiMapPin } from "react-icons/fi";

import { ExampleBadge } from "@/components/example-badge";
import type { ListingBusiness } from "@/lib/listings";
import { businessPath } from "@/lib/slugs";
import { storedImage } from "@/lib/images";

// `showCity` names the city under the business, for listings that show more
// than one at a time: "Clifton" on its own doesn't say which city.
export function BusinessCard({ business, showCity = false }: { business: ListingBusiness; showCity?: boolean }) {
    return (
        <article
            data-slot="business-card"
            className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-brand-ink/10 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
        >
            <div className="relative aspect-[16/9] overflow-hidden bg-brand-ink">
                {storedImage(business.coverImageUrl) ? (
                    <Image
                        src={storedImage(business.coverImageUrl)!}
                        alt=""
                        fill
                        sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw"
                        className="object-cover opacity-90 transition duration-500 group-hover:scale-105"
                    />
                ) : (
                    <div className="h-full bg-gradient-to-br from-brand-ink via-[#24345A] to-brand-accent/60" />
                )}

                {business.isSample && <ExampleBadge className="absolute left-3 top-3" />}

                {business.offerCount > 0 && (
                    <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-brand-ink shadow-sm">
                        {business.offerCount} {business.offerCount === 1 ? "offer" : "offers"}
                    </span>
                )}
            </div>

            {/* Not positioned, so the name's link covers the whole card. */}
            <div className="flex flex-1 flex-col px-5 pb-5">
                <div className="relative -mt-8 flex items-end justify-between gap-3">
                    {storedImage(business.logoUrl) ? (
                        <Image
                            src={storedImage(business.logoUrl)!}
                            alt=""
                            width={64}
                            height={64}
                            className="size-16 rounded-2xl border-4 border-white object-cover shadow-sm"
                        />
                    ) : (
                        <span className="flex size-16 items-center justify-center rounded-2xl border-4 border-white bg-[#FFF4E8] text-xl font-semibold text-brand-accent-text shadow-sm">
                            {business.name.charAt(0).toUpperCase()}
                        </span>
                    )}

                    <span className="mb-1 truncate rounded-full bg-[#FFF4E8] px-3 py-1 text-xs font-medium text-brand-ink/75">
                        {business.categoryName}
                    </span>
                </div>

                <h3 className="mt-3 text-lg font-semibold text-brand-ink">
                    <Link
                        href={businessPath(business)}
                        className="after:absolute after:inset-0 focus-visible:outline-none"
                    >
                        {business.name}
                    </Link>
                </h3>

                {(business.area || (showCity && business.city)) && (
                    <p className="mt-1 flex items-center gap-1 text-sm text-brand-ink/70">
                        <FiMapPin aria-hidden="true" className="size-3.5" />
                        {[business.area, showCity && business.city !== business.area ? business.city : null]
                            .filter(Boolean)
                            .join(", ")}
                    </p>
                )}

                {business.description && (
                    <p className="mt-3 line-clamp-2 flex-1 text-sm leading-6 text-brand-ink/65">
                        {business.description}
                    </p>
                )}

                {business.topOffer && (
                    <p className="mt-4 truncate rounded-xl bg-brand-paper px-3 py-2.5 text-sm">
                        <span className="font-semibold text-brand-accent-text">
                            {business.topOffer.discount}
                        </span>
                        {/* Skip the title when it just repeats the discount. */}
                        {!business.topOffer.title
                            .toLowerCase()
                            .startsWith(business.topOffer.discount.toLowerCase()) && (
                            <span className="text-brand-ink/70"> · {business.topOffer.title}</span>
                        )}
                    </p>
                )}
            </div>
        </article>
    );
}

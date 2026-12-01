import { ShopLogo } from "@/components/shop-logo";

// The top of a place's page (mockups 142 to 144): the logo beside the
// name, the line saying whether they are open and where they are, and
// the description.
//
// One component, drawn by the real page at /@handle and by the small
// preview in the setup flow, so the thing a business is shown while
// filling the page in is the thing the page actually does. They used
// to be two drawings and the preview still had a cover strip across
// the top months after the page stopped having one.

export function PlacePageHeader({
    name,
    logoUrl,
    accent,
    statusLine,
    description,
    size = "page",
}: {
    name: string;
    logoUrl: string | null;
    accent: string;
    // "Open till 5 · Gloucester Road", or whatever of it is true.
    statusLine: string | null;
    description: string | null;
    // The preview is the same thing at two thirds the size.
    size?: "page" | "preview";
}) {
    const small = size === "preview";

    return (
        <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
                <ShopLogo name={name} logoUrl={logoUrl} accent={accent} size={small ? 36 : 48} />

                <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                    {/* The name is the page's one h1. The preview is
                        a picture of a page inside another page, so it
                        must not add a second. */}
                    {small ? (
                        <span className="font-heading text-[17px] font-extrabold leading-none tracking-[-0.5px]">
                            {name}
                        </span>
                    ) : (
                        <h1 className="m-0 font-heading text-[22px] font-extrabold leading-none tracking-[-0.5px]">
                            {name}
                        </h1>
                    )}

                    {statusLine && (
                        <span
                            className={`font-semibold text-[#4F4A42] ${
                                small ? "text-[11px]" : "text-[13px]"
                            }`}
                        >
                            {statusLine}
                        </span>
                    )}
                </span>
            </div>

            {description && (
                <p
                    className={`m-0 leading-[1.45] text-[#4F4A42] ${
                        small ? "line-clamp-2 text-[13px]" : "text-[15px]"
                    }`}
                >
                    {description}
                </p>
            )}
        </div>
    );
}

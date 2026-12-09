import { Button } from "@/components/ui/button";
import { socialsOf, type SocialKey } from "@/lib/social-links";

// Where else to find a business, on its public page.
//
// Named pills rather than brand marks (mockup 213): a row of logos is
// a row of other people's brands on somebody's own page, and the one
// word says the same thing without borrowing anybody's mark.
//
// Renders nothing at all when there are none, rather than an empty
// card: a heading over a blank space reads as something broken.
export function SocialLinks({
    business,
    businessName,
}: {
    business: Partial<Record<`${SocialKey}_url`, string | null>>;
    businessName: string;
}) {
    const links = socialsOf(business);

    if (links.length === 0) return null;

    return (
        <div className="flex flex-wrap items-center gap-2">
            {links.map(({ network, url }) => (
                <Button
                    key={network.key}
                    variant="soft"
                    size="sm"
                    nativeButton={false}
                    className="no-underline"
                    render={
                        <a
                            href={url}
                            target="_blank"
                            // noreferrer as well as noopener: these go
                            // to somebody else's site and there is no
                            // reason to tell it which page sent them.
                            rel="noopener noreferrer"
                            // The name as well as the network, because
                            // a screen reader reads this list on its
                            // own and "Instagram" six times down a
                            // directory is not an answer to "whose".
                            aria-label={`${businessName} on ${network.label}`}
                        />
                    }
                >
                    {network.label}
                </Button>
            ))}
        </div>
    );
}

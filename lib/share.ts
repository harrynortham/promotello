import { rewardWording } from "@/lib/stamp-card-design";
import { absoluteUrl } from "@/lib/site";

// Links people share carry ?ref=share so views from them can be counted.
export function shareLink(path: string) {
    return `${absoluteUrl(path)}?ref=share`;
}

export function offerShareCaption(offer: { title: string; discount: string; businessName: string }) {
    return `${offer.discount} at ${offer.businessName}: ${offer.title}. Claim it free on Promotello 👇`;
}

// A page, rather than one thing on it: it stays true whether or not
// they have an offer running or a card to join, which is the whole
// point of sharing the page instead of the offer.
export function businessShareCaption(business: { businessName: string }) {
    return `${business.businessName} is on Promotello. See what we're running and claim it free on your phone, nothing to download 👇`;
}

export function stampCardShareCaption(card: { stampsRequired: number; reward: string; businessName: string }) {
    return `Our stamp card is live: collect ${card.stampsRequired} stamps at ${card.businessName} and get ${rewardWording(card.reward)}. Join it free, nothing to download 👇`;
}

export type ShareTarget = {
    url: string;
    text: string;
};

// Links that open each network's own share screen.
export function shareLinks({ url, text }: ShareTarget) {
    const u = encodeURIComponent(url);
    const t = encodeURIComponent(text);

    return {
        whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
        facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
        x: `https://x.com/intent/post?text=${t}&url=${u}`,
        email: `mailto:?subject=${t}&body=${encodeURIComponent(`${text}\n\n${url}`)}`,
    };
}

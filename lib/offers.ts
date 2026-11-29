export type Offer = {
  id: string;
  slug: string;
  category: string;
  discount: string;
  title: string;
  description: string;
  availability: string;
  business: string;
  businessId: string;
  expiresAt: string;
  terms: string;
  businessLogoUrl?: string | null;
  imageUrl?: string | null;
};

// "Has it ended?", for the places that ask Postgres and the places
// that ask in TypeScript.
//
// expires_at is null when an offer runs until the shop stops it
// (20270404090000). A `.gte("expires_at", today)` filter drops those
// rows, because the comparison is null rather than true -- so every
// listing has to say the null case out loud or a standing offer
// quietly vanishes from the site.
export function stillRunning(today: string) {
    return `expires_at.is.null,expires_at.gte.${today}`;
}

export function hasEnded(expiresAt: string | null | undefined, today: string) {
    return expiresAt !== null && expiresAt !== undefined && expiresAt < today;
}

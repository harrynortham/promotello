import type { Metadata } from "next";
import { Suspense } from "react";

import HelpCentre, {
    type HelpGuide,
} from "@/components/help-centre";
import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";

// Customer help, under /me with the customer's own header and footer.
//
// It was at /help/shoppers, inside the marketing group, which gave
// somebody reading about their own stamp card a header full of
// Pricing and Features. The guides are unchanged; only what is
// around them is. /help/shoppers redirects here
// (lib/marketing-moves.ts), because it has been a public address.
export const metadata: Metadata = {
    title: "Help with your offers and stamp cards",
    description:
        "Help with finding offers, grabbing offers, using codes and managing your Promotello account.",
    alternates: { canonical: "/me/help" },
};

const guides: HelpGuide[] = [
    {
        id: "find-a-deal",
        category: "Discovering offers",
        title: "Find an offer you’ll enjoy",
        description: "Search, browse categories and discover businesses.",
        steps: [
            "Open Explore to see what's on near you.",
            "Search for an offer or a business, or pick a category.",
            "Sort by newest, most popular or ending soon.",
            "Open anything that catches your eye and read the full details before you claim.",
        ],
        link: {
            label: "Explore offers",
            href: "/explore",
        },
    },
    {
        id: "business-details",
        category: "Discovering offers",
        title: "Check a business before visiting",
        description: "Find its location, opening hours and contact details.",
        steps: [
            "Open the place's page, from their link or a poster.",
            "Open its page to read about it and see what it's offering.",
            "Check the address and opening hours before you set off.",
            "Use its website or contact details for anything you need to ask first.",
        ],
        note:
            "If an offer needs a booking, call ahead rather than turning up.",
        link: {
            label: "Find a business",
            href: "/businesses",
        },
    },
    {
        id: "claim-an-offer",
        category: "Claims & vouchers",
        title: "Claim an offer",
        description: "Get a redemption code for an available offer.",
        steps: [
            "Open the offer and read what you get.",
            "Check when you can use it, when it ends, and any conditions.",
            "Sign in, or create an account if you haven't got one.",
            "Choose Get this deal. Your voucher appears straight away.",
            "Have it ready on your phone when you visit.",
        ],
        note:
            "Claiming isn't booking. If the offer says to book a table or an appointment, do that too.",
        link: {
            label: "Browse offers",
            href: "/offers",
        },
    },
    {
        id: "find-your-code",
        category: "Claims & vouchers",
        title: "Find a code you’ve already claimed",
        description: "Access your claimed offers from your dashboard.",
        steps: [
            "Sign in with the account you used to claim it.",
            "Open My vouchers in your dashboard.",
            "Find the offer and open it to show its QR code and short code.",
        ],
        note:
            "No confirmation email? Check My vouchers before claiming again — the voucher is there even when the email isn't.",
        link: {
            label: "Open my vouchers",
            href: "/dashboard/offers",
        },
    },
    {
        id: "use-your-code",
        category: "Claims & vouchers",
        title: "Use your offer at the business",
        description: "Know what to do when you arrive.",
        steps: [
            "Check the offer hasn't ended and applies to the visit you're making.",
            "Follow anything it says about booking or times.",
            "Show the voucher on your phone to a member of staff.",
            "They scan it and mark it used as they give you the deal.",
        ],
        note:
            "Claimed means the voucher is yours. Used means the business has given you the deal.",
    },
    {
        id: "code-problem",
        category: "Claims & vouchers",
        title: "Get help with a redemption",
        description: "What to check if your code won't work.",
        steps: [
            "Check the offer hasn't ended, and that you're inside any days or times it sets.",
            "Check whether the voucher is already marked as used.",
            "Ask the business to look the code up on their side.",
            "Still stuck? Contact us with the business name, the offer and what happened.",
        ],
        note:
            "If a voucher was marked used by mistake, ask the business or contact us. Making a second account to claim again isn't the way round it.",
        link: {
            label: "Contact support",
            href: "/contact",
        },
    },
    {
        id: "join-stamp-card",
        category: "Stamp cards",
        title: "Join a stamp card",
        description: "Start collecting stamps at a business you like.",
        steps: [
            "Open the business\u2019s page, or scan its QR poster with your phone camera.",
            "Choose Join the stamp card.",
            "Sign in, or create an account if you haven\u2019t got one yet.",
            "Your card appears under My stamp cards, ready for its first stamp.",
        ],
        note:
            "The card lives in your Promotello account, so there's nothing to download and nothing to leave at home. Some cards aren't taking new members, and the business\u2019s page says so \u2014 the people already collecting on one carry on as normal.",
        link: {
            label: "My stamp cards",
            href: "/dashboard/stamp-cards",
        },
    },
    {
        id: "collect-stamp",
        category: "Stamp cards",
        title: "Collect a stamp",
        description: "What to do when you pay.",
        steps: [
            "Open My stamp cards and pick the card for the business you're in.",
            "Show the QR code on the card to a member of staff when you pay.",
            "They scan it with their own phone and the stamp appears on your card.",
            "If their camera will not scan it, they can type the code printed under the QR instead.",
        ],
        note:
            "Only the business\u2019s team can add stamps, so nobody can stamp their own card.",
        link: {
            label: "My stamp cards",
            href: "/dashboard/stamp-cards",
        },
    },
    {
        id: "stamp-card-reward",
        category: "Stamp cards",
        title: "Claim your reward",
        description: "What happens when the card is full.",
        steps: [
            "Collect the number of stamps shown on the card.",
            "The card then says \u201cReward ready: ask staff to redeem it\u201d.",
            "Show it to a member of staff on your next visit and they will hand the reward over.",
            "The card starts again, so you can work towards the next one.",
        ],
        note:
            "Your card keeps a count of the rewards you have had from that business. If the business has stopped handing that card out, it finishes when you claim your reward instead of starting again — and the card they run now is already in My stamp cards, with your next stamp going on it.",
    },
    {
        id: "stamp-card-new-phone",
        category: "Stamp cards",
        title: "Use your card on another phone",
        description: "Your stamps follow your account, not your handset.",
        steps: [
            "Sign in with the same email address you used to join the card.",
            "Open My stamp cards.",
            "Every card and every stamp is where you left it.",
        ],
        note:
            "Stamps are kept against your account, so a new phone or a cleared browser doesn't lose them.",
        link: {
            label: "Sign in",
            href: "/login",
        },
    },
    {
        id: "edit-profile",
        category: "Your account",
        title: "Update your profile",
        description: "Change your name, photo or preferred town.",
        steps: [
            "Open Account settings from the header menu.",
            "Choose Profile.",
            "Update your display name or optional town or city, then save.",
            "Use Upload photo, Change photo or Remove to manage your profile image.",
        ],
        note:
            "Photos must be JPG, PNG or WebP and smaller than 2 MB. Your personal profile is shared across customer and business areas.",
        link: {
            label: "Edit my profile",
            href: "/account",
        },
    },
    {
        id: "login-security",
        category: "Your account",
        title: "Change your email address",
        description: "Manage the address you use to sign in.",
        steps: [
            "Open Account settings and choose Security.",
            "Enter the new address and select Update email.",
            "Follow the confirmation instructions sent to both addresses.",
        ],
        note:
            "Your current address keeps working until the change is confirmed, so keep access to it.",
        link: {
            label: "Open Security settings",
            href: "/account",
        },
    },
    {
        id: "sign-in-code",
        category: "Your account",
        title: "Sign in with a code",
        description: "No password to remember.",
        steps: [
            "Open the sign-in page and enter your email address.",
            "Check your inbox for a six-digit code from Promotello.",
            "Type the code in to sign in.",
        ],
        note:
            "A code lasts an hour and works once. If it has expired, ask for a new one — and never share a code with anyone, including us.",
        link: {
            label: "Sign in",
            href: "/login",
        },
    },
    {
        id: "notifications",
        category: "Privacy & preferences",
        title: "See what has happened",
        description: "Your offers, vouchers and the places you follow.",
        steps: [
            "Open the account menu in the header. A dot on your photo means something is unread.",
            "Choose Notifications.",
            "Open one to go to what it's about, or mark it read and leave it.",
        ],
        note:
            "We email you as well. Which emails arrive is up to you, on Email preferences; what has happened is here either way.",
        link: {
            label: "Open your notifications",
            href: "/notifications",
        },
    },
    {
        id: "email-preferences",
        category: "Privacy & preferences",
        title: "Choose your email preferences",
        description: "Control optional updates from Promotello.",
        steps: [
            "Open Account settings and choose Email preferences.",
            "Switch optional email categories on or off.",
            "Select Save preferences.",
        ],
        note:
            "Password resets, email confirmations, and essential account messages are separate from optional emails.",
        link: {
            label: "Manage email preferences",
            href: "/account/emails",
        },
    },
    {
        id: "privacy-requests",
        category: "Privacy & preferences",
        title: "Request your data or account deletion",
        description: "Find the right way to contact us about your privacy.",
        steps: [
            "Open Privacy in your account settings.",
            "Read what we hold and what you can ask for.",
            "Email support from your account address and tell us what you need.",
            "We may ask you to confirm it's you before we act.",
        ],
        note:
            "If you also run a business on Promotello, hand it over or cancel its subscription first, because deleting your account affects it too.",
        link: {
            label: "Open Privacy settings",
            href: "/account/privacy",
        },
    },
];

export default function CustomerHelpPage() {
    return (
        <div className="flex min-h-dvh flex-col bg-brand-ink">
            <Suspense fallback={<div className="h-16 bg-brand-ink lg:h-[76px]" />}>
                <CustomerHeader />
            </Suspense>

            <div className="flex-1">
                <HelpCentre
                    audience="Customer help centre"
                    title="Stuck? Start here."
                    description="Short guides for offers, codes and your stamp cards."
                    searchPlaceholder="Search claims, sign-in codes, profile photos…"
                    guides={guides}
                    contactHref="/me/contact"
                />
            </div>

            <Suspense fallback={null}>
                <CustomerFooter variant="public" />
            </Suspense>
        </div>
    );
}
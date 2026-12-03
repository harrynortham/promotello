import type { Metadata } from "next";

import { FOUNDING_TRIAL_DAYS, TRIAL_DAYS, freeFor } from "@/lib/billing";
import HelpCentre, {
    type HelpGuide,
} from "@/components/help-centre";
import {
    BUSINESS_REASONS,
    BUSINESS_SUSPENSIONS,
    fixOnAPage,
    HELP_ANCHORS,
    OFFER_REASONS,
    OFFER_SUSPENSIONS,
} from "@/lib/review-reasons";

export const metadata: Metadata = {
    title: "Business Help Centre",
    description:
        "Practical guides to offers, vouchers, stamp cards, QR posters, followers, automations, your team and billing.",
};

const guides: HelpGuide[] = [
    {
        id: "add-business",
        category: "Business setup",
        title: "Add your business",
        description: "Create a profile and prepare for review.",
        steps: [
            "Create an account or sign in.",
            "Open the business dashboard and choose Add your business.",
            "Complete the onboarding form with your business details.",
            "After creation, choose Open to carry on setting up your profile.",
            "Check the approval status shown in your business overview.",
        ],
        note:
            "Your business must be approved before its offers can appear publicly.",
        link: {
            label: "Add a business",
            href: "/business/setup/new",
        },
    },
    {
        id: "update-business",
        category: "Business setup",
        title: "Update your public business profile",
        description: "Manage your logo, description, location and hours.",
        steps: [
            "Open your business dashboard and choose Open on the business you want.",
            "Choose Business profile from the business navigation.",
            "Update the information you want customers to see.",
            "Save your changes and check the public profile.",
        ],
        note:
            "Owners and business admins can edit business details. Your personal profile is managed separately in Account settings.",
        link: {
            label: "Open business dashboard",
            href: "/business/dashboard",
        },
    },
    {
        id: "switch-business",
        category: "Business setup",
        title: "Switch between businesses",
        description: "Move between the businesses you belong to.",
        steps: [
            "Open the business dashboard to see your business cards.",
            "Choose Open on the business you want.",
            "On desktop, use the business switcher in the sidebar to change businesses.",
            "On mobile, open the business menu to find the switcher.",
        ],
        note:
            "Only businesses you belong to are available. The switcher appears when you have more than one business.",
    },
    {
        id: "create-promotion",
        category: "Offers",
        title: "Create an offer",
        description: "Prepare an offer customers can understand.",
        steps: [
            "Open your business and choose Offers.",
            "Choose Create offer.",
            "Add a title, description and image, then choose the type of offer and fill in what it needs.",
            "Choose when it can be used and who it is for, then set the expiry, terms and an optional total claim limit.",
            "Submit the offer and check its approval status.",
        ],
        note:
            "Owners and business admins can create offers. Both the business and offer must be approved for public visibility.",
        link: {
            label: "Open business dashboard",
            href: "/business/dashboard",
        },
    },
    {
        id: "claim-limits",
        category: "Offers",
        title: "Understand offer claim limits",
        description: "Choose how many customers can claim an offer.",
        steps: [
            "Set a total claim limit when you create or edit the offer. It is optional.",
            "Pick a number your stock, your staff and your space can actually handle.",
            "Watch the claim count and how many are left on your Offers page.",
            "Once the limit is reached, nobody else can claim it.",
        ],
        note:
            "The limit counts claims, not visits. Someone can claim a voucher and never come in.",
    },
    {
        id: "when-an-offer-runs",
        category: "Offers",
        title: "Say when an offer can be used",
        description: "Certain days, certain times or new customers only.",
        steps: [
            "Create or edit an offer.",
            "Under When can it be used?, choose Any time you're open, Certain days, or Certain days and times.",
            "Press the days it runs. For times, fill in From, Until, or just one of them for an open end.",
            "Under Who is it for?, choose Everyone or New customers only.",
        ],
        note: "Your card says it back to you as you answer: \u201cWeekdays, until 10am\u201d. Running out is the claim limit's job, and anything else unusual belongs in the terms.",
    },
    {
        id: "approval",
        category: "Offers",
        title: "Check why an offer is not public",
        description: "Review approval and availability before contacting support.",
        steps: [
            "Check your business has been approved.",
            "Check the offer itself has been approved.",
            "Check the offer has not passed its end date.",
            "If it says Rejected, the reason is on the offer itself in Offers — read it and change what it asks for.",
            "Still looks wrong? Contact support and we will take a look.",
        ],
        note:
            "Approved does not always mean claimable. An offer that has expired or hit its claim limit is still approved, but closed.",
        link: {
            label: "Contact business support",
            href: "/contact",
        },
    },
    {
        id: HELP_ANCHORS.business,
        category: "Business setup",
        title: "Why a business wasn't approved",
        description: "What we look for, and how to get it live.",
        steps: [
            "Open your business dashboard: the reason is on your overview, under the banner.",
            "Read what it asks for and change it in Business profile.",
            "Send the page for review again from your overview.",
            "We answer the same day. Reply to the email we sent if anything is unclear.",
        ],
        lists: [
            {
                title: "The reasons we turn a business down",
                items: BUSINESS_REASONS.filter((reason) => reason.says !== "").map(
                    (reason) => `${reason.says} ${fixOnAPage(reason.fix)}`,
                ),
            },
        ],
        note:
            "Being turned down is not the end of it: nothing is deleted, your page stays exactly as you left it, and most businesses are live the same week. We would rather tell you what is missing than lose you.",
        link: { label: "Open business dashboard", href: "/business/dashboard" },
    },
    {
        id: HELP_ANCHORS.offer,
        category: "Offers",
        title: "Why an offer wasn't approved",
        description: "What we check, and what to change.",
        steps: [
            "Open your business and choose Offers.",
            "Find the offer marked Rejected: the reason and what to change are on it.",
            "Choose Edit offer, make the change and save.",
            "Saving sends it back to us. We check it the same day.",
        ],
        lists: [
            {
                title: "The reasons we turn an offer down",
                items: OFFER_REASONS.filter((reason) => reason.says !== "").map(
                    (reason) => `${reason.says} ${fixOnAPage(reason.fix)}`,
                ),
            },
        ],
        note:
            "Every one of these comes down to the same thing: a customer should know what they get before they walk in, and your staff should be able to check it in a second. Reply to the email and we will write the wording for you.",
    },
    {
        id: HELP_ANCHORS.suspended,
        category: "Offers",
        title: "What suspended means, and how to get back",
        description: "Taken down after being live, and what it costs you.",
        steps: [
            "Read the reason: it is on your dashboard, on the business or the offer it is about.",
            "Do the one thing it asks for, or reply to the email we sent.",
            "We answer the same day, and put it back as soon as it is settled.",
        ],
        lists: [
            {
                title: "What a suspension does and doesn't do",
                items: [
                "Your page or offer comes down, and a poster pointing at a suspended offer sends people to your page instead of nowhere.",
                "Vouchers customers already claimed are not cancelled. Somebody turning up with one is holding something real, and you should honour it.",
                "Stamp cards keep running: stamps already collected stay collected, and nobody loses a reward over this.",
                "Nothing is deleted. Your profile, offers, photos, followers and analytics are all exactly as you left them.",
                    "It is not a cancellation and it does not touch your plan or your billing.",
                ],
            },
            {
                title: "Why we take something down",
                items: [...BUSINESS_SUSPENSIONS, ...OFFER_SUSPENSIONS]
                    .filter((reason) => reason.says !== "")
                    // Both sides share causes word for word in places
                    // ("you asked us to"), and the article is one list.
                    .filter(
                        (reason, index, all) =>
                            all.findIndex((other) => other.label === reason.label) === index,
                    )
                    .map((reason) => reason.says),
            },
        ],
        note:
            "Most suspensions are a complaint we need your side of, or an offer that has run out of whatever it gave away. They are usually settled the same day. Reply to the email, or contact us, and we will tell you exactly what was reported.",
        link: { label: "Contact business support", href: "/contact" },
    },
    {
        id: "edit-promotion",
        category: "Offers",
        title: "Edit an offer",
        description: "Keep your offer information accurate.",
        steps: [
            "Open your business and choose Offers.",
            "Find the offer and choose Edit offer.",
            "Make your changes and save.",
            "Check its approval status afterwards: editing an approved offer sends it back for review.",
        ],
        note:
            "If people have already claimed it, remember they claimed the old terms. Contact support if you need a hand with those.",
    },
    {
        id: "validate-code",
        category: "Customer redemptions",
        title: "Redeem a customer’s voucher",
        description: "Scan it on your phone and mark it as used.",
        steps: [
            "Sign in to Promotello on your phone with your business account.",
            "Point your phone camera at the QR code on the customer’s voucher and open the link.",
            "Check the offer shown matches what the customer is asking for.",
            "Tap Mark as used, then give them the deal.",
            "No QR code? Find the customer’s code on your Redemptions page instead.",
        ],
        note:
            "You’ll see a warning if the voucher was already used, the offer has ended, or it’s outside its set hours. Reward vouchers from automations (codes starting with G) work the same way.",
    },
    {
        id: "unused-claims",
        category: "Customer redemptions",
        title: "Understand unused claims",
        description: "Why claims and completed redemptions are different.",
        steps: [
            "A claim means someone has taken a voucher for your offer.",
            "A used redemption means your team has scanned it and given them the deal.",
            "Leave a voucher unused until the customer has actually had it.",
            "Compare the two numbers to see how many claims turned into visits.",
        ],
        note:
            "Do not mark vouchers used to tidy up the list. An unused voucher is not a visit, and the gap between the two is worth knowing.",
    },
    {
        id: "redemption-problem",
        category: "Customer redemptions",
        title: "Resolve a code or redemption issue",
        description: "What to check when a redemption does not look right.",
        steps: [
            "Check you are looking at the right business.",
            "Compare the code carefully with the customer’s screen.",
            "Check whether it has already been marked as used.",
            "Check the offer’s end date and terms.",
            "Contact support with the offer name and what happened if you cannot sort it there and then.",
        ],
        note:
            "Do not ask a customer to claim again from another account to get round a problem. Contact us and we will sort it properly.",
        link: {
            label: "Contact business support",
            href: "/contact",
        },
    },
    {
        id: "invite-team",
        category: "Team & access",
        title: "Invite a team member",
        description: "Give colleagues access to your business.",
        steps: [
            "As the business owner, open the business and choose Team.",
            "Enter the colleague’s email address and choose an available role.",
            "Send the invitation.",
            "Ask the colleague to open the invitation while signed in with the invited email address.",
            "Check the team page after they accept.",
        ],
        note:
            "An invitation sent to one email cannot be accepted by an account using a different email.",
    },
    {
        id: "team-permissions",
        category: "Team & access",
        title: "Understand team permissions",
        description: "Give each colleague the access they need.",
        steps: [
            "Owners invite people and manage who has access.",
            "Owners and admins can edit the business and its offers.",
            "Members can see redemptions and mark vouchers as used when a customer pays.",
            "Missing a page you expected? Ask the owner to check your role.",
        ],
        note:
            "Being on a team never gives anyone access to someone else’s personal account settings.",
    },
    {
        id: "business-emails",
        category: "Notifications & reporting",
        title: "Choose business email notifications",
        description: "Manage summaries and offer availability updates.",
        steps: [
            "Open your business and choose Notifications.",
            "Switch on the daily summary, fully claimed alerts and low inventory warnings you want.",
            "Set the low inventory threshold to suit the offer.",
            "Save.",
        ],
        note:
            "Owners and admins can change these. Your own personal emails are separate, under Account settings.",
    },
    {
        id: "performance",
        category: "Notifications & reporting",
        title: "Review offer activity",
        description: "Use your dashboard to understand the response.",
        steps: [
            "Open your business overview to see how your offers are doing.",
            "Check the claim count on each offer.",
            "Open Redemptions to see which vouchers your team has marked used.",
            "Open How it's going, and pick the period you want: this week, this month, the last 3 months, or since you joined.",
        ],
        note:
            "Claims and redemptions count different things, and neither is revenue on its own. Check them against your own takings before drawing conclusions.",
    },
    {
        id: "how-its-going",
        category: "Notifications & reporting",
        title: "What the numbers on How it's going mean",
        description: "Where each figure comes from, and what it does not count.",
        steps: [
            "Open How it's going from your dashboard.",
            "Pick a period: this week, this month, the last 3 months, or since you joined.",
            "Everything on the page changes to that period, and compares it with the same length of time before it.",
            "Press \u201cSee these numbers as a table\u201d if you would rather read them than look at bars.",
        ],
        lists: [
            {
                title: "What each number counts",
                items: [
                    "Walked in: offers used plus stamps given. Somebody who uses an offer and collects a stamp on the same visit counts twice \u2014 a stamp belongs to a card and an offer to an account, and a guest card has no account, so there is nothing the two share to join them by.",
                    "Saw your page: every view of your page and your offers, not every person. One customer who looks three times is three.",
                    "Tapped something: a press on anything your page offers \u2014 an offer, your directions, your phone number, a link. It appears once there is something in it.",
                    "Grabbed an offer: a voucher claimed, whether or not it was ever used.",
                    "Used it: a voucher your staff marked used.",
                    "Came back for more: somebody who used a second offer or earned a second stamp.",
                ],
            },
            {
                title: "Where they found you",
                items: [
                    "Instagram bio: they arrived from your link-in-bio page.",
                    "Posters: they scanned one of your QR posters. All your posters count together \u2014 we cannot tell one from another.",
                    "Shared links: they followed a link somebody shared from Promotello.",
                    "Everywhere else: a visit we cannot place, including every visit from before we started telling them apart.",
                ],
            },
        ],
        note:
            "Days and weeks are London ones and a week starts on Monday. Nothing is shown until the numbers can back it: the busiest days wait for a fortnight, \u201cTry this\u201d waits four weeks, and a turn-up rate waits until ten people have grabbed something, because one person either way would swing it.",
        link: {
            label: "Open your dashboard",
            href: "/business/dashboard",
        },
    },
    {
        id: "customers-page",
        category: "Notifications & reporting",
        title: "Your Customers list",
        description: "Who is on your stamp card, and what you can and cannot see.",
        steps: [
            "Open Customers from your dashboard.",
            "Use the chips to narrow the list: everyone, the stamp card, the people one stamp away, or the ones who have gone quiet.",
            "Search by first name to find somebody.",
        ],
        lists: [
            {
                title: "What each thing means",
                items: [
                    "Nearly there: one stamp from their reward.",
                    "Reward ready: their card is full and they have not taken the reward yet.",
                    "Gone quiet: on your stamp card, with no stamp and no used voucher for 30 days.",
                    "Last visit: the later of their last stamp and their last used voucher.",
                    "Joined: the month they started their card, or \u201cthis week\u201d if it was the last seven days.",
                ],
            },
            {
                title: "What you can and cannot see",
                items: [
                    "First names only. Not surnames, and not an initial.",
                    "Never an email address, a phone number or a birthday.",
                    "How many people follow you is a number. Who they are is not something we show you, and the policy says so.",
                    "Somebody with an account who never set a name shows as \u201cCard ending\u201d and the last four of their card number.",
                    "Only owners and admins can open this page.",
                ],
            },
        ],
        note:
            "Dates are London ones, and a month without a stamp or a used voucher is what counts as gone quiet.",
        link: {
            label: "Open your dashboard",
            href: "/business/dashboard",
        },
    },
    {
        id: "personal-account",
        category: "Your account",
        title: "Update your own account",
        description: "Manage your personal profile, login and preferences.",
        steps: [
            "Open the account menu in the header and choose Account settings.",
            "Use Profile for your name and photo.",
            "Use Security to change the email address you sign in with.",
            "Use Email preferences for the optional personal emails, and Notifications in the account menu for what has happened.",
            "Use Privacy to request a copy of your data or delete your account.",
        ],
        note:
            "If you’re the only owner of a business with a team or a subscription, hand it over or cancel the subscription before deleting your account.",
        link: {
            label: "Open Account settings",
            href: "/account",
        },
    },
    {
        id: "stamp-card",
        category: "Stamp cards",
        title: "Start a stamp card",
        description: "Set up a digital stamp card on Pro.",
        steps: [
            "Open your business and choose Stamp card.",
            "Choose how many stamps it takes, from 3 to 20.",
            "Describe the reward and add any terms.",
            "Pick the card colour and the stamp icon. The card beside the form changes as you choose, and it is the card customers carry.",
            "Save it. Customers can now join from your page or your QR poster.",
        ],
        note: "Stamp cards are part of Pro and Growth. On Free a card you have already started keeps running — your staff keep stamping and nobody loses a stamp — but nobody new can join it.",
        link: { label: "Open business dashboard", href: "/business/dashboard" },
    },
    {
        // Not "stamp-card": that is the guide above, about
        // starting one. Two guides shared the id, so React
        // drew one of them with a duplicate key and the page
        // carried two elements with the same DOM id -- which
        // also meant an anchor to it could only ever reach the
        // first.
        id: "stamp-a-card",
        category: "Stamp cards",
        title: "Stamp a customer’s card",
        description: "Add a stamp by scanning their phone.",
        steps: [
            "Ask the customer to open their stamp card on their phone.",
            "Scan the QR code on their card with your phone camera and open the link.",
            "Tap Add a stamp. One stamp per visit, however much they spend.",
            "When the card is full it says Reward ready. Give them the reward, then tap Redeem reward and the card starts again.",
        ],
        note:
            "Only members of your team can add stamps, and nobody can stamp their own card. Scanning the same card twice within ten minutes is treated as a double scan and refused.",
    },
    {
        id: "staff-guide",
        category: "Stamp cards",
        title: "Print the guide for your staff",
        description: "One page for whoever is on the counter.",
        steps: [
            "Open your business and choose Stamp card or Redemptions.",
            "Choose Print the staff guide.",
            "Print it, or save it as a PDF and send it to your team.",
        ],
        note:
            "One sheet of A4: what to do when somebody holds out a voucher or a stamp card, and what each message on the screen means. It names your own card, so whoever reads it knows what they are promising, and it carries a QR code that opens the staff tools on their phone.",
        link: { label: "Open business dashboard", href: "/business/dashboard" },
    },
    {
        id: "card-finishes",
        category: "Stamp cards",
        title: "Change the deal without breaking a promise",
        description: "What happens to the cards people are already holding.",
        steps: [
            "Start a new card, or stop handing out the one you have. Either way the old card comes off your page and nobody new can join it.",
            "The customers holding one carry on collecting until it is full.",
            "When it fills, they claim the reward once and that card is finished — it does not start again.",
            "The moment it fills they are given the card you hand out now, and their next stamp goes on that one.",
            "If you have no card on offer at that moment, they are given one as soon as you start the next.",
        ],
        note:
            "When somebody pays, a full card that is no longer handed out says “This card is full”: redeem the reward rather than stamping it. Hand the old card out again and everybody holding one picks it up from where their stamps stand.",
    },
    {
        id: "qr-posters",
        category: "QR posters",
        title: "Make and print a QR poster",
        description: "Turn passers-by into followers and customers.",
        steps: [
            "Open your business and choose QR posters.",
            "Name it after where it will go, like Front window, and choose what it opens.",
            "Pick a paper size and a poster colour, then write the headline and the small line that print on it.",
            "Print it at A4 or A5, put it up, and check its scan count after a few days to see which spots work best.",
        ],
        note: "The Free plan includes one poster. Pro and Growth have no limit.",
    },
    {
        id: "followers",
        category: "Followers and emails",
        title: "How followers and offer emails work",
        description: "Customers who follow you hear about new offers.",
        steps: [
            "Customers follow you from your page, an offer page or your QR poster.",
            "On Pro and Growth, each new offer is emailed to your followers once it is approved and goes live.",
            "Your follower count is shown in Analytics.",
        ],
        note: "You see how many followers you have, but not who they are. Every email has an unsubscribe link.",
    },
    {
        id: "google-reviews",
        category: "Followers and emails",
        title: "Get more Google reviews",
        description: "Ask customers who just visited for a review.",
        steps: [
            "In Google Business Profile, choose Ask for reviews and copy your link.",
            "Open your business, choose Business profile and paste it into Google review link.",
            "Customers who used a voucher or got a stamp in the last two weeks are asked for a review.",
        ],
        note: "Review prompts are part of Pro and Growth. Customers aren’t asked again for three months after clicking.",
    },
    {
        id: "automations",
        category: "Pro and Growth",
        title: "Messages that send themselves",
        description: "Eight of them, in your own words.",
        steps: [
            "Open your business and choose Customers, then On autopilot.",
            "Switch on the ones you want. Welcome and Reward ready are already on.",
            "Press Change the words on any of them to write your own line. The chips drop in your business name, the reward, how many stamps are left or the offer title.",
            "For the four that carry a reward, set what it is and how long it lasts.",
        ],
        note:
            "On Pro: a welcome when somebody starts your stamp card, a nudge when it is full, your followers told about each new offer, and a reward when a customer brings somebody new in. Growth adds a welcome for new followers, birthdays, win-backs and a nudge when somebody is one stamp away. Nobody gets more than one of your nudges in a day — if two are due, the one with a reward goes first and the other waits. The two stamp card messages are never held back, because they are about a card somebody is already holding, and they go to everyone with a card including people who joined without an account. Every other message carries a way to unsubscribe from your business.",
    },
    {
        id: "stamp-card-messages",
        category: "Pro and Growth",
        title: "What your stamp card sends",
        description: "Three messages, without you doing anything.",
        steps: [
            "Welcome goes out when somebody starts a card with you.",
            "Reward ready goes out the moment their card fills.",
            "Nearly there is the optional one: switch it on and it goes when somebody is one stamp away.",
        ],
        note:
            "Welcome and Reward ready are on by default and go to everyone holding a card, including people who joined without an account. Nearly there is off until you switch it on, and goes only to customers who said yes to hearing from you. Each one sends once per card per fill: a stamp taken off and put back on does not send it again.",
    },
    {
        id: "quiet-hours",
        category: "Growth",
        title: "Hold staff to an offer's times",
        description: "A voucher that can only be marked used in its window.",
        steps: [
            "Create or edit an offer and choose Certain days and times.",
            "Tick Only let staff redeem it at these times.",
            "Save. Customers can claim it any time but only use it in that window.",
        ],
        note: "Saying when an offer runs is on every plan; holding your staff to it is part of Growth. Times are UK time, and staff see a warning if a customer tries to use it outside the window.",
    },
    {
        id: "hand-over",
        category: "Your team",
        title: "Hand over a business",
        description: "Make someone else the owner.",
        steps: [
            "Open your business and choose Team.",
            "In Hand over this business, enter the new owner’s email address.",
            "Send the hand-over. You can also copy the link and send it yourself.",
            "When they accept, they become the owner and you leave the team.",
        ],
        note: "The link lasts 14 days. Sending a new hand-over replaces any pending one.",
    },
    {
        id: "plans",
        category: "Plans and billing",
        title: "Choose, change or cancel a plan",
        description: "Free, Pro and Growth.",
        steps: [
            "Open your business and choose Billing.",
            `Pick Pro or Growth. The first ${freeFor(TRIAL_DAYS)} is free — ${freeFor(FOUNDING_TRIAL_DAYS)} on a founding place — and starting a trial takes no card.`,
            "Add a card before the trial ends to carry on. Do nothing and it stops on that day, with nothing charged and nothing to remember to cancel.",
            "Already subscribed? Switch between Pro and Growth from the same page.",
            "Use Manage billing to add or update your card, see invoices or cancel.",
        ],
        note: "Each business gets one free trial. A trial that ends without a card moves to Free on the day it ends; a paid plan you cancel keeps going until the end of the period you have paid for.",
        link: { label: "See pricing", href: "/pricing" },
    },
];

export default function BusinessHelpPage() {
    return (
        <HelpCentre
            audience="Business help centre"
            title="Stuck? Start here."
            description="Short guides for the things businesses ask most."
            searchPlaceholder="Search the help centre"
            guides={guides}
            contactHref="/contact"
            alternateHref="/help/shoppers"
            alternateLabel="Looking for customer support?"
            gettingStartedHref="/getting-started"
        />
    );
}
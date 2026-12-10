import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// The words at the top of the customer area's home page.
//
// Mockups 75 and 81 draw one case -- "Morning, Priya." over "One
// reward ready and two offers to use." -- and the brief asks for the
// ones they do not: nobody's name, nothing ready, nothing at all.
// They are here rather than in the page because they are the kind of
// sentence that is easier to read as a list than to find inside JSX.

export function timeOfDay(now: Date, timeZone = DEFAULT_TIME_ZONE) {
    const hour = Number(
        new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone }).format(now),
    );

    if (hour < 12) return "Morning";
    if (hour < 18) return "Afternoon";

    return "Evening";
}

// "Morning, Priya." or, with no name on the account, "Morning." The
// mockup's full stop is part of it.
export function homeGreeting(now: Date, firstName?: string | null, timeZone?: string) {
    const when = timeOfDay(now, timeZone);

    return firstName ? `${when}, ${firstName}.` : `${when}.`;
}

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

function spell(n: number) {
    return n < COUNT.length ? COUNT[n] : String(n);
}

// The line under the greeting. It counts the two things a person came
// to do something about, and says so in words. 227 puts "ready to
// use" once, at the end, over both: "One reward and two offers ready
// to use." It read "One reward ready and two offers to use." until
// 227 was drawn.
export function homeSummary(rewardsReady: number, offersToUse: number) {
    if (rewardsReady === 0 && offersToUse === 0) {
        return "Nothing waiting just now.";
    }

    const rewards = rewardsReady === 1 ? "one reward" : `${spell(rewardsReady)} rewards`;
    const offers = offersToUse === 1 ? "one offer" : `${spell(offersToUse)} offers`;

    const line = [rewardsReady > 0 ? rewards : null, offersToUse > 0 ? offers : null]
        .filter(Boolean)
        .join(" and ");

    return `${line.charAt(0).toUpperCase()}${line.slice(1)} ready to use.`;
}

// The line under "Stamp cards" (mockup 76): how many are on the go,
// and the joke about the coat pocket, which is the point of the
// thing. It counts cards a person can still collect on, not ones
// they have finished.
export function cardsOnTheGoLine(onTheGo: number, finished: number) {
    if (onTheGo === 0) {
        return finished > 0
            ? "Nothing on the go right now."
            : "Every card you collect, kept on your phone.";
    }

    const word = spell(onTheGo);
    const count =
        onTheGo === 1 ? "One card" : `${word.charAt(0).toUpperCase()}${word.slice(1)} cards`;

    return `${count} on the go. None in your coat pocket.`;
}

// A customer who is holding nothing at all: no stamp card, no offer
// in any state, and no place followed. Their home is the one that
// says how it fills up (mockups 216 and 217) rather than three
// dashed boxes announcing three absences.
//
// Offers count whatever state they are in. Somebody whose one offer
// expired last month is not new -- they have been round the loop, and
// telling them how to start reads as though we were not watching.
export function holdsNothing({
    stampCards,
    offers,
    follows,
}: {
    stampCards: number;
    offers: number;
    follows: number;
}) {
    return stampCards === 0 && offers === 0 && follows === 0;
}

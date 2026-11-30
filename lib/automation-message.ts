// The one line a business writes, and the four things it can drop
// into it.
//
// Everything else in the email is fixed -- the business row, the
// voucher or the card, the footer, the unsubscribe -- because those
// are the parts that have to be right. This is the sentence in their
// own voice.

export const PLACEHOLDERS = {
    business: "the business name",
    reward: "what they get",
    "stamps left": "how many stamps to go",
    offer: "the offer title",
} as const;

export type Placeholder = keyof typeof PLACEHOLDERS;

export const MESSAGE_MIN = 20;
export const MESSAGE_MAX = 240;

// Written {like this}, which is what the chips under the field put in.
const TOKEN = /\{([^}]*)\}/g;

export type MessageValues = Partial<Record<Placeholder, string>>;

// What is wrong with it, or null. One sentence, no jargon: the person
// reading it is writing a message, not debugging a template.
export function whatIsWrongWith(message: string): string | null {
    const trimmed = message.trim();

    if (trimmed.length < MESSAGE_MIN) {
        return `That's a bit short. Give it at least ${MESSAGE_MIN} characters.`;
    }

    if (trimmed.length > MESSAGE_MAX) {
        return `That's too long. Keep it under ${MESSAGE_MAX} characters.`;
    }

    const unknown = [...trimmed.matchAll(TOKEN)]
        .map((match) => match[1].trim())
        .filter((name) => !(name in PLACEHOLDERS));

    if (unknown.length > 0) {
        const known = Object.keys(PLACEHOLDERS)
            .map((name) => `{${name}}`)
            .join(", ");

        return `We don't know what {${unknown[0]}} means. You can use ${known}.`;
    }

    return null;
}

// The message with the real values in it.
//
// A placeholder we have no value for comes out rather than printing
// itself: "7 more and the next one's on the house" is a sentence, and
// "{stamps left} more" is a bug in somebody's inbox. The spacing is
// tidied afterwards so the line does not keep the hole.
export function fillIn(message: string, values: MessageValues) {
    return message
        .replace(TOKEN, (whole, raw: string) => {
            const name = raw.trim() as Placeholder;

            if (!(name in PLACEHOLDERS)) return whole;

            return values[name] ?? "";
        })
        .replace(/\s{2,}/g, " ")
        .replace(/\s+([.,!?])/g, "$1")
        .trim();
}

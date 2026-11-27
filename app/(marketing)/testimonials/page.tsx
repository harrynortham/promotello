import { redirect } from "next/navigation";

// No customer stories yet; send visitors to the home page until there
// are real ones to show.
//
// Straight to "/" rather than to /business, which is itself a
// redirect now (lib/marketing-moves.ts) -- two hops where one will
// do, and the second one permanent so a crawler remembers the wrong
// destination.
export default function TestimonialsPage() {
    redirect("/");
}

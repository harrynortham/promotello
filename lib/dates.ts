// A timestamp N days back, for "this week" style filters.
//
// Here rather than inline in a page because reading the clock inside a
// Server Component's body is flagged as impure during render. In a
// component that has already awaited connection() it is neither
// impure nor a mistake -- that call is what makes the render dynamic
// -- but the rule cannot see that, and a named function says plainly
// what the clock is being read for.
//
// `now` is an argument so this can be tested without one.
export function daysAgo(days: number, now: Date = new Date()) {
    return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

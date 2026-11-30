import Link from "next/link";

import { Pagination } from "@/components/blog/pagination";
import { PostCard } from "@/components/blog/post-card";
import { blogCategories } from "@/keystatic.config";
import type { PostSummary } from "@/lib/blog";

export const BLOG_TITLE = "Notes from the high street.";
export const BLOG_INTRO =
    "Practical ideas for getting people through the door, written for people who run places.";

// The blog home and category pages.
export function BlogListing({
    posts,
    category,
    title,
    intro,
    basePath,
    page = 1,
    totalPages = 1,
}: {
    // Only the posts for this page; the pager handles the rest.
    posts: PostSummary[];
    category: string | null;
    title: string;
    intro: string;
    basePath: string;
    page?: number;
    totalPages?: number;
}) {
    return (
        // docs/restyle/mockups/34-blog.html.
        <main className="flex-1 bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <section className="py-10 sm:py-14">
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        Blog
                    </span>

                    <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        {title}
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">{intro}</p>

                    <nav aria-label="Blog categories" className="mt-8 flex flex-wrap gap-2">
                        {[{ label: "All", value: null }, ...blogCategories].map((item) => {
                            const active = item.value === category;

                            return (
                                <Link
                                    key={item.label}
                                    href={item.value ? `/blog/category/${item.value}` : "/blog"}
                                    aria-current={active ? "page" : undefined}
                                    className={`flex min-h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors ${
                                        active
                                            ? "bg-brand-paper text-brand-ink"
                                            : "bg-[#24221F] text-brand-paper hover:bg-[#2f2d29]"
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>
                </section>

                <section>
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight">Latest</h2>

                    {posts.length === 0 ? (
                        <p className="mt-7 rounded-[22px] border border-dashed border-brand-paper/25 p-10 text-center text-[#D9D4C8]">
                            No posts here yet. New guides are on their way.
                        </p>
                    ) : (
                        <div className="mt-7 flex flex-col gap-5">
                            {posts.map((post) => (
                                <PostCard key={post.slug} post={post} />
                            ))}
                        </div>
                    )}

                    <Pagination basePath={basePath} page={page} totalPages={totalPages} />
                </section>

                <section className="py-10 sm:py-14">
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-[28px] bg-brand-accent p-7 text-brand-ink sm:p-10 lg:p-12">
                        <h2 className="min-w-0 flex-[1_1_320px] font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            Rather just try it?
                        </h2>

                        <Link
                            href="/business/register"
                            className="flex min-h-14 items-center rounded-full bg-brand-ink px-7 font-heading text-[17px] font-extrabold text-brand-accent"
                        >
                            Claim your free page
                        </Link>
                    </div>
                </section>
            </div>
        </main>
    );
}

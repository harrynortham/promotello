import Image from "next/image";
import Link from "next/link";

import type { PostSummary } from "@/lib/blog";

// docs/restyle/mockups/34-blog.html: a row, not a tile. Category,
// title, a line of summary and the way in, with the photo beside it
// when there is one.
export function PostCard({ post }: { post: PostSummary }) {
    return (
        <article className="group relative flex flex-wrap items-center gap-x-8 gap-y-5 rounded-[26px] bg-[#24221F] p-6 transition-transform hover:-translate-y-0.5 sm:p-8">
            <div className="min-w-0 flex-[3_1_320px]">
                <p className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-accent">
                    {post.categoryLabel}
                </p>

                <h3 className="mt-3 font-heading text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                    <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0">
                        {post.title}
                    </Link>
                </h3>

                <p className="mt-3 max-w-2xl leading-7 text-[#D9D4C8]">{post.summary}</p>

                <p className="mt-5 flex items-center gap-2 font-heading font-extrabold text-brand-accent">
                    Read it
                    <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                        →
                    </span>
                </p>
            </div>

            {post.coverImage && (
                <div className="min-w-0 flex-[1_1_200px]">
                    <Image
                        src={post.coverImage}
                        alt={post.coverAlt}
                        width={400}
                        height={260}
                        className="h-40 w-full rounded-[18px] object-cover"
                    />
                </div>
            )}
        </article>
    );
}

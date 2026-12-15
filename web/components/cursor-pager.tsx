import Link from "next/link";
import type { ComponentProps } from "react";
import { PageFirst, PageNext, Pagination } from "@rensaar/ui";

type Href = ComponentProps<typeof Link>["href"];

/**
 * The pager of a list paged by cursor, which goes to the next page or back
 * to the first.
 */
export function CursorPager({
  words,
  first,
  next,
}: {
  words: { pages: string; firstPage: string; nextPage: string };
  /** The first page, when this is a later one. */
  first?: Href;
  /** The next page, while there is one. */
  next?: Href;
}) {
  return (
    <Pagination label={words.pages} className="justify-end">
      <PageFirst asChild disabled={!first} label={words.firstPage}>
        {first ? <Link href={first} /> : null}
      </PageFirst>
      <PageNext asChild disabled={!next} label={words.nextPage}>
        {next ? <Link href={next} /> : null}
      </PageNext>
    </Pagination>
  );
}

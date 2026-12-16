import Link from "next/link";

import { catalogHref, type CatalogQuery } from "@/lib/catalog-url";

export function Pagination({ query, totalPages }: { query: CatalogQuery; totalPages: number }) {
  if (totalPages <= 1) {
    return null;
  }
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav className="pagination" aria-label="Pagination">
      {query.page > 1 && (
        <Link href={catalogHref({ ...query, page: query.page - 1 })} rel="prev">
          Previous
        </Link>
      )}
      <ol>
        {pages.map((page) => (
          <li key={page}>
            <Link
              href={catalogHref({ ...query, page })}
              aria-label={`Page ${page}`}
              aria-current={page === query.page ? "page" : undefined}
            >
              {page}
            </Link>
          </li>
        ))}
      </ol>
      {query.page < totalPages && (
        <Link href={catalogHref({ ...query, page: query.page + 1 })} rel="next">
          Next
        </Link>
      )}
    </nav>
  );
}

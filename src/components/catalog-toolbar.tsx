import Form from "next/form";
import Link from "next/link";

import type { Category } from "@/lib/catalog-model";
import { SORT_OPTIONS, catalogHref, type CatalogQuery } from "@/lib/catalog-url";

/**
 * Category filter, search and sorting. Each control is a link or a GET form, so
 * the state lives in the page address: it can be shared, bookmarked and works
 * without scripts.
 */
export function CatalogToolbar({
  query,
  categories,
}: {
  query: CatalogQuery;
  categories: Category[];
}) {
  return (
    <div className="toolbar">
      <nav aria-label="Categories">
        <ul className="chips">
          <li>
            <Link
              href={catalogHref({ search: query.search, sort: query.sort })}
              aria-current={query.category ? undefined : "true"}
            >
              All products
            </Link>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={catalogHref({ search: query.search, sort: query.sort, category: category.slug })}
                aria-current={query.category === category.slug ? "true" : undefined}
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="toolbar-row">
        <Form className="search" action="/" role="search">
          {query.category && <input type="hidden" name="category" value={query.category} />}
          {query.sort !== "newest" && <input type="hidden" name="sort" value={query.sort} />}
          <label htmlFor="search-input">Search products</label>
          <input
            id="search-input"
            type="search"
            name="q"
            defaultValue={query.search}
            placeholder="Espresso, kettle, mug…"
          />
          <button className="button button-secondary" type="submit">
            Search
          </button>
        </Form>

        <nav aria-label="Sort products">
          <ul className="chips chips-small">
            {SORT_OPTIONS.map((option) => (
              <li key={option.id}>
                <Link
                  href={catalogHref({ category: query.category, search: query.search, sort: option.id })}
                  aria-current={query.sort === option.id ? "true" : undefined}
                >
                  {option.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

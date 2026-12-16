export const PRODUCTS_PER_PAGE = 12;

export const SORT_OPTIONS = [
  { id: "newest", label: "Newest" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
] as const;

export type SortId = (typeof SORT_OPTIONS)[number]["id"];

/** What the product list shows. Everything in it lives in the page address. */
export type CatalogQuery = {
  page: number;
  category: string;
  search: string;
  sort: SortId;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Reads the product list state from URL search params; anything unknown falls back to the default. */
export function parseCatalogQuery(params: SearchParams): CatalogQuery {
  const page = Number.parseInt(first(params.page), 10);
  const sort = first(params.sort);
  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    category: first(params.category).trim().toLowerCase().slice(0, 200),
    search: first(params.q).trim().slice(0, 200),
    sort: SORT_OPTIONS.some((option) => option.id === sort) ? (sort as SortId) : "newest",
  };
}

/** The address of the product list for a state. Defaults are left out, so the plain list is "/". */
export function catalogHref(query: Partial<CatalogQuery>): string {
  const params = new URLSearchParams();
  if (query.category) {
    params.set("category", query.category);
  }
  if (query.search) {
    params.set("q", query.search);
  }
  if (query.sort && query.sort !== "newest") {
    params.set("sort", query.sort);
  }
  if (query.page && query.page > 1) {
    params.set("page", String(query.page));
  }
  const search = params.toString();
  return search ? `/?${search}` : "/";
}

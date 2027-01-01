/**
 * Páginas de produtos da loja (`/perfumes`, `/body-splash`, `/promocoes` e `/busca`): o que cada uma mostra e os
 * filtros, que ficam no endereço para o link poder ser compartilhado e o "voltar" do navegador funcionar.
 */
import { isOnSale } from "@/lib/pricing"
import type { PriceRange } from "@/lib/priceRanges"
import { sortProducts, type SortKey } from "@/lib/showcase"
import type { Product } from "@/lib/types"
import { ROUTES } from "@/routes"

export type CatalogPageId = "perfumes" | "bodySplash" | "sale" | "search"

export const GENDERS = [
  { value: "feminino", label: "Feminino", perfumes: "Perfumes femininos" },
  { value: "masculino", label: "Masculino", perfumes: "Perfumes masculinos" },
  { value: "unissex", label: "Unissex", perfumes: "Perfumes unissex" },
] as const
export type Gender = (typeof GENDERS)[number]["value"]

export const FAMILIES = [
  { value: "floral", label: "Floral" },
  { value: "amadeirado", label: "Amadeirado" },
  { value: "citrico", label: "Cítrico" },
  { value: "oriental", label: "Oriental" },
  { value: "aquatico", label: "Aquático" },
  { value: "frutado", label: "Frutado" },
  { value: "gourmand", label: "Gourmand" },
  { value: "aromatico", label: "Aromático" },
  { value: "fougere", label: "Fougère" },
  { value: "chipre", label: "Chipre" },
  { value: "couro", label: "Couro" },
] as const
export type Family = (typeof FAMILIES)[number]["value"]

/** Como cada ordenação aparece em `?ordem=`. */
const SORT_PARAMS: Record<SortKey, string> = {
  relevance: "relevancia",
  best_sellers: "mais-vendidos",
  newest: "novidades",
  discount: "maior-desconto",
  price_asc: "menor-preco",
  price_desc: "maior-preco",
  name: "nome",
}

/** Ordenação da página quando o endereço não diz nenhuma. */
export const defaultSort = (page: CatalogPageId): SortKey => (page === "sale" ? "discount" : "relevance")

/** O que o endereço pede. Valor desconhecido vale como ausente. */
export interface CatalogView {
  search: string
  gender: Gender | null
  family: Family | null
  min: number | null
  max: number | null
  /** Só os body splash, nas páginas que têm os dois tipos. */
  bodySplash: boolean
  sort: SortKey
  /** Quantos produtos a lista mostra: cresce com "Mostrar mais". */
  limit: number
}

/** Produtos da primeira leva e de cada "Mostrar mais". */
export const BATCH_SIZE = 24

const oneOf = <T extends string>(options: readonly { value: T }[], value: string | null): T | null =>
  options.find((option) => option.value === value)?.value ?? null

function priceParam(value: string | null): number | null {
  if (value === null || value.trim() === "") return null
  const price = Number(value)
  return Number.isFinite(price) && price >= 0 ? price : null
}

/** As páginas com os dois tipos de produto, onde faz sentido filtrar por tipo. */
const hasBothKinds = (page: CatalogPageId) => page === "sale" || page === "search"

export function readView(params: URLSearchParams, page: CatalogPageId): CatalogView {
  const sort = (Object.keys(SORT_PARAMS) as SortKey[]).find((key) => SORT_PARAMS[key] === params.get("ordem"))
  const limit = Number(params.get("mostrar"))
  return {
    search: page === "search" ? (params.get("q") ?? "").trim() : "",
    gender: oneOf(GENDERS, params.get("genero")),
    family: oneOf(FAMILIES, params.get("familia")),
    min: priceParam(params.get("min")),
    max: priceParam(params.get("max")),
    bodySplash: hasBothKinds(page) && params.get("tipo") === "body-splash",
    sort: sort ?? defaultSort(page),
    limit: Number.isInteger(limit) && limit > BATCH_SIZE ? limit : BATCH_SIZE,
  }
}

export type CatalogParam = "q" | "genero" | "familia" | "min" | "max" | "tipo" | "ordem" | "mostrar"
export type CatalogParamChanges = Partial<Record<CatalogParam, string | null>>

/** O endereço com as mudanças; `null` ou vazio tira o parâmetro. Mudar um filtro volta à primeira leva. */
export function changeParams(params: URLSearchParams, changes: CatalogParamChanges): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const [name, value] of Object.entries({ mostrar: null, ...changes })) {
    if (value) next.set(name, value)
    else next.delete(name)
  }
  return next
}

/** O parâmetro de uma ordenação; a da própria página não precisa aparecer no endereço. */
export const sortParam = (sort: SortKey, page: CatalogPageId) => (sort === defaultSort(page) ? null : SORT_PARAMS[sort])

/** Tira todos os filtros, mas não a busca nem a ordenação. */
export const NO_FILTERS: CatalogParamChanges = { genero: null, familia: null, min: null, max: null, tipo: null }

export const hasFilters = ({ gender, family, min, max, bodySplash }: CatalogView) =>
  gender !== null || family !== null || min !== null || max !== null || bodySplash

const pathWith = (path: string, changes: CatalogParamChanges) => {
  const query = changeParams(new URLSearchParams(), changes).toString()
  return query ? `${path}?${query}` : path
}
export const genderPath = (gender: Gender) => pathWith(ROUTES.perfumes, { genero: gender })
export const searchPath = (term: string) => pathWith(ROUTES.search, { q: term.trim() })
export const priceRangePath = ({ min, max }: PriceRange) =>
  pathWith(ROUTES.perfumes, { min: min === null ? null : String(min), max: max === null ? null : String(max) })

export function catalogTitle(page: CatalogPageId, { search, gender }: CatalogView): string {
  const option = GENDERS.find((g) => g.value === gender)
  switch (page) {
    case "perfumes": return option?.perfumes ?? "Perfumes"
    case "bodySplash": return option ? `Body Splash ${option.label.toLowerCase()}` : "Body Splash"
    case "sale": return "Promoções"
    case "search": return search ? `Resultados para “${search}”` : "Todos os produtos"
  }
}

const BELONGS: Record<CatalogPageId, (product: Product) => boolean> = {
  perfumes: (p) => !p.bodySplash,
  bodySplash: (p) => p.bodySplash === true,
  sale: isOnSale,
  search: () => true,
}

/** Os produtos da página, antes dos filtros. */
export const pageProducts = (products: readonly Product[], page: CatalogPageId) => products.filter(BELONGS[page])

interface SelectContext {
  rankedIds: readonly string[]
  firstId: string | null
}

/** Em Feminino e Masculino, os unissex também servem: entram num bloco à parte, com os mesmos filtros e ordem. */
export const suggestsUnisex = (page: CatalogPageId, { gender }: CatalogView) =>
  page === "perfumes" && (gender === "feminino" || gender === "masculino")

/** Os produtos da página, filtrados e na ordem pedida. */
export function selectProducts(products: readonly Product[], page: CatalogPageId, view: CatalogView, context: SelectContext): Product[] {
  const { search, gender, family, min, max, bodySplash } = view
  const term = search.toLowerCase()
  const matches = pageProducts(products, page).filter((p) =>
    (!term || [p.name, p.brand, p.olfactiveFamily, p.bodySplash ? "body splash" : ""].join(" ").toLowerCase().includes(term))
    && (gender === null || p.category.toLowerCase() === gender)
    && (family === null || (p.olfactiveFamily ?? "").toLowerCase().split(",").some((f) => f.trim() === family))
    && p.price >= (min ?? 0)
    && p.price <= (max ?? Infinity)
    && (!bodySplash || p.bodySplash === true))
  return sortProducts(matches, view.sort, context)
}

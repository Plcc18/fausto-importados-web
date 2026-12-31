/**
 * Organização da página inicial: seções fixas da loja ("Destaques", "Mais vendidos" e as novidades) e a ordem padrão da vitrine.
 * As seções saem do catálogo já carregado (mais vendidos e novidades só trazem os IDs) e não dependem de campanha.
 */
import type { ResolvedCollection } from "@/lib/campaign/collections"
import type { Launch } from "@/lib/homeExtras"
import type { Product } from "@/lib/types"

/** Quantos produtos cada seção mostra antes do "Ver todos". */
export const SECTION_PREVIEW_SIZE = 4

/** `?colecao=` das seções. Compridos de propósito, para não coincidirem com os das coleções de campanha. */
export const FEATURED_SLUG = "destaques-da-loja"
export const BEST_SELLERS_SLUG = "mais-vendidos-da-loja"
export const ALL_LAUNCHES_SLUG = "novidades-da-loja"
/** Pelo id: o link continua valendo se a novidade mudar de nome. */
export const launchSlug = (id: string) => `novidade-${id}`

/** Com menos produtos vendidos que isto, "Mais vendidos" não diz nada: a seção não aparece. */
export const MIN_BEST_SELLERS = 4

export interface ShowcaseSection extends ResolvedCollection {
  /** Os que aparecem na página inicial: sem os que uma seção acima já mostra. `products` é a lista do "Ver todos". */
  preview: Product[]
  /** Card largo, com descrição: um produto sozinho num card comum deixaria a fileira vazia. */
  wide?: boolean
}

/** Do cadastro mais novo para o mais antigo; sem data (cache antigo), vai para o fim. */
export function compareNewest(a: Product, b: Product): number {
  const left = a.createdAt ?? ""
  const right = b.createdAt ?? ""
  return left === right ? 0 : left < right ? 1 : -1
}

/** Produtos que as coleções da campanha já mostram na página inicial. */
export const shownInCollections = (collections: readonly ResolvedCollection[]): Set<string> =>
  new Set(collections.flatMap((c) => c.products.slice(0, SECTION_PREVIEW_SIZE).map((p) => p.id)))

/** `null` quando não há nada a mostrar: lista vazia, ou tudo já aparece acima. */
function section(title: string, slug: string, products: Product[], shownAbove: ReadonlySet<string>): ShowcaseSection | null {
  const preview = products.filter((p) => !shownAbove.has(p.id)).slice(0, SECTION_PREVIEW_SIZE)
  return preview.length > 0 ? { title, slug, products, preview } : null
}

/**
 * Seção "Destaques": os marcados como destaque no painel, do mais novo para o mais antigo. Esgotado não entra.
 */
export function featuredSection(products: readonly Product[], shownAbove: ReadonlySet<string>): ShowcaseSection | null {
  const featured = products.filter((p) => p.featured === true && p.inStock).sort(compareNewest)
  return section("Destaques", FEATURED_SLUG, featured, shownAbove)
}

/** Os produtos desses IDs, na ordem deles. Fora do catálogo ou esgotado não entra. */
function available(products: readonly Product[], ids: readonly string[]): Product[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  return ids.flatMap((id) => byId.get(id) ?? []).filter((p) => p.inStock)
}

/**
 * Seção de uma novidade, com o nome e a ordem escolhidos no painel. Esgotado não entra. Se tudo dela já aparece acima
 * (comum numa novidade de um produto só, que também é destaque), repete: a novidade não pode sumir da loja.
 * Com um produto só, o card é largo.
 */
export function launchSection(products: readonly Product[], launch: Launch, shownAbove: ReadonlySet<string>): ShowcaseSection | null {
  const own = available(products, launch.productIds)
  const build = (shown: ReadonlySet<string>) => section(launch.title, launchSlug(launch.id), own, shown)
  const result = build(shownAbove) ?? build(new Set())
  return result && { ...result, wide: own.length === 1 }
}

/** Todas as novidades juntas, sem repetir produto: o que o filtro rápido "Novidades" abre. */
export function allLaunches(products: readonly Product[], launches: readonly Launch[]): ResolvedCollection | null {
  const all = available(products, [...new Set(launches.flatMap((l) => l.productIds))])
  return all.length > 0 ? { title: "Novidades", slug: ALL_LAUNCHES_SLUG, products: all } : null
}

/** Seção "Mais vendidos", na ordem que a API manda (`rankedIds`). Esgotado não entra. */
export function bestSellersSection(
  products: readonly Product[], rankedIds: readonly string[], shownAbove: ReadonlySet<string>,
): ShowcaseSection | null {
  const ranked = available(products, rankedIds)
  return ranked.length >= MIN_BEST_SELLERS ? section("Mais vendidos", BEST_SELLERS_SLUG, ranked, shownAbove) : null
}

/** Ordenação "Mais vendidos": os classificados na frente; o resto mantém a ordem em que estava. */
export function sortByRanking(products: readonly Product[], rankedIds: readonly string[]): Product[] {
  const rank = new Map(rankedIds.map((id, i) => [id, i]))
  const position = (p: Product) => rank.get(p.id) ?? rankedIds.length
  return [...products].sort((a, b) => position(a) - position(b))
}

/**
 * Ordem padrão da vitrine: mais novos primeiro e, no fim, os que as seções acima já mostram. Ninguém sai da lista.
 * `firstId` (link compartilhado, `?produto=`) vem antes de todos: os detalhes só abrem se o card estiver na página 1.
 */
export function defaultOrder(products: readonly Product[], shownAbove: ReadonlySet<string>, firstId: string | null): Product[] {
  const rank = (p: Product) => (p.id === firstId ? 0 : shownAbove.has(p.id) ? 2 : 1)
  return [...products].sort((a, b) => rank(a) - rank(b) || compareNewest(a, b))
}

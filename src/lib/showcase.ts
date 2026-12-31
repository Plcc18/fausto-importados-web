/**
 * Organização da página inicial: seções fixas da loja (hoje, "Destaques") e a ordem padrão da vitrine.
 * As seções saem do catálogo já carregado, sem nenhuma requisição a mais, e não dependem de campanha.
 */
import type { ResolvedCollection } from "@/lib/campaign/collections"
import type { Product } from "@/lib/types"

/** Quantos produtos cada seção mostra antes do "Ver todos". */
export const SECTION_PREVIEW_SIZE = 4

/** `?colecao=` dos destaques. Comprido de propósito, para não coincidir com o de uma coleção de campanha. */
export const FEATURED_SLUG = "destaques-da-loja"

export interface ShowcaseSection extends ResolvedCollection {
  /** Os que aparecem na página inicial: sem os que uma seção acima já mostra. `products` é a lista do "Ver todos". */
  preview: Product[]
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

/**
 * Seção "Destaques": os marcados como destaque no painel, do mais novo para o mais antigo. Esgotado não entra.
 * `null` quando não há nada a mostrar (nenhum marcado, ou todos já aparecem acima).
 */
export function featuredSection(products: readonly Product[], shownAbove: ReadonlySet<string>): ShowcaseSection | null {
  const featured = products.filter((p) => p.featured === true && p.inStock).sort(compareNewest)
  const preview = featured.filter((p) => !shownAbove.has(p.id)).slice(0, SECTION_PREVIEW_SIZE)
  return preview.length > 0 ? { title: "Destaques", slug: FEATURED_SLUG, products: featured, preview } : null
}

/**
 * Ordem padrão da vitrine: mais novos primeiro e, no fim, os que as seções acima já mostram. Ninguém sai da lista.
 * `firstId` (link compartilhado, `?produto=`) vem antes de todos: os detalhes só abrem se o card estiver na página 1.
 */
export function defaultOrder(products: readonly Product[], shownAbove: ReadonlySet<string>, firstId: string | null): Product[] {
  const rank = (p: Product) => (p.id === firstId ? 0 : shownAbove.has(p.id) ? 2 : 1)
  return [...products].sort((a, b) => rank(a) - rank(b) || compareNewest(a, b))
}

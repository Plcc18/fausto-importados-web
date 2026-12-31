/**
 * Organização da página inicial: seções fixas da loja ("Destaques", "Mais vendidos" e as novidades) e a ordem padrão da vitrine.
 * As seções saem do catálogo já carregado (mais vendidos e novidades só trazem os IDs) e não dependem de campanha.
 * Cada seção mostra os próprios produtos, mesmo que outra já mostre algum deles: o que foi escolhido no painel não some.
 */
import type { ResolvedCollection } from "@/lib/campaign/collections"
import type { Launch } from "@/lib/homeExtras"
import type { Product } from "@/lib/types"

/** Quantos produtos cada seção mostra antes do "Ver todos". */
export const SECTION_PREVIEW_SIZE = 4

/** `?colecao=` das seções. Compridos de propósito, para não coincidirem com os das coleções de campanha. */
export const FEATURED_SLUG = "destaques-da-loja"
export const BEST_SELLERS_SLUG = "mais-vendidos-da-loja"
/** Pelo id: o link continua valendo se a novidade mudar de nome. */
export const launchSlug = (id: string) => `novidade-${id}`

/** Id do elemento de cada seção na página, para rolar até ela. */
export const sectionElementId = (slug: string) => `secao-${slug}`

/** Com menos produtos vendidos que isto, "Mais vendidos" não diz nada: a seção não aparece. */
export const MIN_BEST_SELLERS = 4

export interface ShowcaseSection extends ResolvedCollection {
  /** Novidade: ganha a etiqueta "Novidade", e o botão "Novidades" do topo leva até ela. */
  isLaunch?: boolean
  /** Card largo, com descrição: um produto sozinho num card comum deixaria a fileira vazia. */
  wide?: boolean
}

/** Do cadastro mais novo para o mais antigo; sem data (cache antigo), vai para o fim. */
export function compareNewest(a: Product, b: Product): number {
  const left = a.createdAt ?? ""
  const right = b.createdAt ?? ""
  return left === right ? 0 : left < right ? 1 : -1
}

/** `null` sem nenhum produto: seção vazia não aparece. */
const section = (title: string, slug: string, products: Product[]): ShowcaseSection | null =>
  products.length > 0 ? { title, slug, products } : null

/** Seção "Destaques": os marcados como destaque no painel, do mais novo para o mais antigo. Esgotado não entra. */
export function featuredSection(products: readonly Product[]): ShowcaseSection | null {
  return section("Destaques", FEATURED_SLUG, products.filter((p) => p.featured === true && p.inStock).sort(compareNewest))
}

/** Os produtos desses IDs, na ordem deles. Fora do catálogo ou esgotado não entra. */
function available(products: readonly Product[], ids: readonly string[]): Product[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  return ids.flatMap((id) => byId.get(id) ?? []).filter((p) => p.inStock)
}

/** Seção de uma novidade, com o nome e a ordem escolhidos no painel. Esgotado não entra. Com um produto só, o card é largo. */
export function launchSection(products: readonly Product[], launch: Launch): ShowcaseSection | null {
  const result = section(launch.title, launchSlug(launch.id), available(products, launch.productIds))
  return result && { ...result, isLaunch: true, wide: result.products.length === 1 }
}

/** Seção "Mais vendidos", na ordem que a API manda (`rankedIds`). Esgotado não entra. */
export function bestSellersSection(products: readonly Product[], rankedIds: readonly string[]): ShowcaseSection | null {
  const ranked = available(products, rankedIds)
  return ranked.length >= MIN_BEST_SELLERS ? section("Mais vendidos", BEST_SELLERS_SLUG, ranked) : null
}

/** Ordenação "Mais vendidos": os classificados na frente; o resto mantém a ordem em que estava. */
export function sortByRanking(products: readonly Product[], rankedIds: readonly string[]): Product[] {
  const rank = new Map(rankedIds.map((id, i) => [id, i]))
  const position = (p: Product) => rank.get(p.id) ?? rankedIds.length
  return [...products].sort((a, b) => position(a) - position(b))
}

// Sem diferenciar acento nem maiúscula, e com "Perfume 2" antes de "Perfume 10"
const alphabetical = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true })

/**
 * Ordem padrão da vitrine: marca e nome, de A a Z, com os esgotados no fim.
 * `firstId` (link compartilhado, `?produto=`) vem antes de todos: os detalhes só abrem se o card estiver na página 1.
 */
export function defaultOrder(products: readonly Product[], firstId: string | null): Product[] {
  const soldOut = (p: Product) => !p.inStock || (p.stockQuantity !== undefined && p.stockQuantity <= 0)
  const rank = (p: Product) => (p.id === firstId ? 0 : soldOut(p) ? 2 : 1)
  return [...products].sort((a, b) =>
    rank(a) - rank(b) || alphabetical.compare(a.brand.trim(), b.brand.trim()) || alphabetical.compare(a.name.trim(), b.name.trim()))
}

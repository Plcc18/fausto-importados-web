/**
 * Organização da página inicial: seções fixas da loja ("Destaques", novidades, "Body Splash" e "Mais vendidos") e a ordem da vitrine.
 * As seções saem do catálogo já carregado (mais vendidos e novidades só trazem os IDs) e não dependem de campanha.
 * Cada seção mostra os próprios produtos, mesmo que outra já mostre algum deles: o que foi escolhido no painel não some.
 */
import type { ResolvedCollection } from "@/lib/campaign/collections"
import type { Launch } from "@/lib/homeExtras"
import { isOnSale } from "@/lib/pricing"
import { launchLook, type SectionLook } from "@/lib/sectionLook"
import { isSoldOut } from "@/lib/stock"
import type { Product } from "@/lib/types"
import { ROUTES } from "@/routes"

/** Quantos produtos cada seção mostra antes do "Ver todos". */
export const SECTION_PREVIEW_SIZE = 4

/** `?colecao=` das seções. Compridos de propósito, para não coincidirem com os das coleções de campanha. */
export const FEATURED_SLUG = "destaques-da-loja"
export const BODY_SPLASH_SLUG = "body-splash-da-loja"
export const BEST_SELLERS_SLUG = "mais-vendidos-da-loja"
/** Pelo id: o link continua valendo se a novidade mudar de nome. */
export const launchSlug = (id: string) => `novidade-${id}`

/** Id do elemento de cada seção na página, para rolar até ela. */
export const sectionElementId = (slug: string) => `secao-${slug}`

/** Com menos produtos vendidos que isto, "Mais vendidos" não diz nada: a seção não aparece. */
export const MIN_BEST_SELLERS = 4

export interface ShowcaseSection extends ResolvedCollection {
  /** Novidade: ganha a etiqueta "Novidade". */
  isLaunch?: boolean
  /** Card largo, com descrição: um produto sozinho num card comum deixaria a fileira vazia. */
  wide?: boolean
  /** Página com todos: "Ver todos" leva até ela, em vez de abrir a seção no lugar. */
  allHref?: string
  /** Visual próprio (fundo, etiqueta e frase). */
  look?: SectionLook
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

/** Seção "Destaques": os marcados no painel, na mesma ordem em que abrem a vitrine. Esgotado não entra. */
export function featuredSection(products: readonly Product[], rankedIds: readonly string[]): ShowcaseSection | null {
  return section("Destaques", FEATURED_SLUG, sortProducts(products.filter((p) => p.featured === true && p.inStock), "relevance", { rankedIds }))
}

/** Seção "Body Splash", na ordem da loja; "Ver todos" abre a página deles. Esgotado não entra. */
export function bodySplashSection(products: readonly Product[], rankedIds: readonly string[]): ShowcaseSection | null {
  const splashes = sortProducts(products.filter((p) => p.bodySplash === true && p.inStock), "relevance", { rankedIds })
  const result = section("Body Splash", BODY_SPLASH_SLUG, splashes)
  return result && { ...result, allHref: ROUTES.bodySplash, wide: splashes.length === 1 }
}

/** Os produtos desses IDs, na ordem deles. Fora do catálogo ou esgotado não entra. */
function available(products: readonly Product[], ids: readonly string[]): Product[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  return ids.flatMap((id) => byId.get(id) ?? []).filter((p) => p.inStock)
}

/** Seção de uma novidade, com o nome e a ordem escolhidos no painel. Esgotado não entra. Com um produto só, o card é largo. */
export function launchSection(products: readonly Product[], launch: Launch): ShowcaseSection | null {
  const result = section(launch.title, launchSlug(launch.id), available(products, launch.productIds))
  return result && { ...result, isLaunch: true, wide: result.products.length === 1, look: launchLook(launch.title) }
}

/** Seção "Mais vendidos", na ordem que a API manda (`rankedIds`). Esgotado não entra. */
export function bestSellersSection(products: readonly Product[], rankedIds: readonly string[]): ShowcaseSection | null {
  const ranked = available(products, rankedIds)
  return ranked.length >= MIN_BEST_SELLERS ? section("Mais vendidos", BEST_SELLERS_SLUG, ranked) : null
}

// Sem diferenciar acento nem maiúscula, e com "Perfume 2" antes de "Perfume 10"
const alphabetical = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true })
const byName = (a: Product, b: Product) => alphabetical.compare(a.name.trim(), b.name.trim())
const byBrand = (a: Product, b: Product) => alphabetical.compare(a.brand.trim(), b.brand.trim()) || byName(a, b)

/** Quanto o preço está abaixo do original, de 0 (sem promoção) a 1. */
const discountRate = (p: Product) => (isOnSale(p) ? (p.originalPrice - p.price) / p.originalPrice : 0)

/** Compara pela posição na classificação; quem não está nela vem depois, empatado. */
function compareRanking(rankedIds: readonly string[]) {
  const rank = new Map(rankedIds.map((id, i) => [id, i]))
  const position = (p: Product) => rank.get(p.id) ?? rankedIds.length
  return (a: Product, b: Product) => position(a) - position(b)
}

export type SortKey = "relevance" | "best_sellers" | "newest" | "discount" | "price_asc" | "price_desc" | "name"

interface SortContext {
  /** Mais vendidos, do primeiro ao último (`[]` sem vendas ou sem resposta da API). */
  rankedIds: readonly string[]
  /** Numa busca, quanto cada produto responde a ela: vem antes dos destaques na "Relevância". */
  scores?: ReadonlyMap<string, number>
}

/**
 * Ordem da vitrine. "Relevância", a padrão: destaques do painel, mais vendidos e o resto por marca, de A a Z.
 * Em qualquer ordenação, os esgotados vão para o fim, e os empates seguem a relevância.
 */
export function sortProducts(products: readonly Product[], key: SortKey, { rankedIds, scores }: SortContext): Product[] {
  const byRanking = compareRanking(rankedIds)
  const ranked = new Set(rankedIds)
  const group = (p: Product) => (p.featured ? 0 : ranked.has(p.id) ? 1 : 2)
  const byRelevance = (a: Product, b: Product) =>
    (scores?.get(b.id) ?? 0) - (scores?.get(a.id) ?? 0) || group(a) - group(b) || byRanking(a, b) || (a.featured ? compareNewest(a, b) : 0) || byBrand(a, b)
  const compare: Record<SortKey, (a: Product, b: Product) => number> = {
    relevance: byRelevance,
    best_sellers: byRanking,
    newest: compareNewest,
    discount: (a, b) => discountRate(b) - discountRate(a),
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    name: byName,
  }
  return [...products].sort((a, b) =>
    Number(isSoldOut(a)) - Number(isSoldOut(b)) || compare[key](a, b) || byRelevance(a, b))
}

/** Faixas de preço dos botões "Presente" e "Luxo", ajustadas no painel. Só filtram a vitrine: não mexem em preços. */
import type { Product } from "@/lib/types"

/** Limites incluídos na faixa; `null` = sem limite daquele lado. */
export interface PriceRange {
  min: number | null
  max: number | null
}

export interface PriceRanges {
  gift: PriceRange
  luxury: PriceRange
}

/** Valem até a API responder (e se ela ainda não tiver a rota). */
export const DEFAULT_PRICE_RANGES: PriceRanges = { gift: { min: 20, max: 100 }, luxury: { min: 200, max: null } }

const isBound = (value: unknown) => value === null || (typeof value === "number" && Number.isFinite(value))

function isRange(value: unknown): value is PriceRange {
  const range = value as Partial<PriceRange> | null | undefined
  return !!range && isBound(range.min) && isBound(range.max)
}

/** Confere a resposta da API ou do cache; `null` = formato inesperado. */
export function parsePriceRanges(body: unknown): PriceRanges | null {
  const { gift, luxury } = (body ?? {}) as Partial<PriceRanges>
  return isRange(gift) && isRange(luxury) ? { gift, luxury } : null
}

export const hasProductInRange = (products: readonly Product[], { min, max }: PriceRange) =>
  products.some((p) => p.price >= (min ?? 0) && p.price <= (max ?? Infinity))

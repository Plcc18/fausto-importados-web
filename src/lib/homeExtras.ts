/**
 * Extras da página inicial que vêm da API à parte do catálogo: a classificação dos mais vendidos e as novidades. As
 * respostas só trazem IDs, cruzados com o catálogo já carregado. Também as faixas de preço dos filtros rápidos e o WhatsApp da loja. Se uma falhar (ou se a API ainda não tiver a rota),
 * a loja segue sem aquela seção, sem avisar o cliente.
 *
 * A última resposta fica em `localStorage`, para as seções aparecerem junto com o catálogo do cache.
 */
import { useEffect, useState } from "react"
import { API_URL } from "@/lib/api"
import { DEFAULT_PRICE_RANGES, parsePriceRanges, type PriceRanges } from "@/lib/priceRanges"
import { DEFAULT_WHATSAPP, parseStoreContact } from "@/lib/whatsapp"

/** Uma novidade: seção com nome próprio, montada no painel. */
export interface Launch {
  id: string
  title: string
  productIds: string[]
}

interface Extra<T> {
  path: string
  cacheKey: string
  empty: T
  /** Confere a resposta (da API ou do cache); `null` = formato inesperado. */
  parse: (body: unknown) => T | null
}

const field = (body: unknown, name: string): unknown => (body as Record<string, unknown> | null)?.[name]
const isIds = (value: unknown): value is string[] => Array.isArray(value) && value.every((id) => typeof id === "string")

export const BEST_SELLERS: Extra<string[]> = {
  path: "/api/product/best-sellers",
  cacheKey: "fausto_best_sellers_v1",
  empty: [],
  parse: (body) => {
    const ids = field(body, "productIds")
    return isIds(ids) ? ids : null
  },
}

export const LAUNCHES: Extra<Launch[]> = {
  path: "/api/launches",
  cacheKey: "fausto_launches_v1",
  empty: [],
  parse: (body) => {
    const launches = field(body, "launches")
    if (!Array.isArray(launches)) return null
    const valid = launches.every((l) => typeof field(l, "id") === "string" && typeof field(l, "title") === "string" && isIds(field(l, "productIds")))
    return valid ? (launches as Launch[]) : null
  },
}

export const PRICE_RANGES: Extra<PriceRanges> = {
  path: "/api/price-ranges",
  cacheKey: "fausto_price_ranges_v1",
  empty: DEFAULT_PRICE_RANGES,
  parse: parsePriceRanges,
}

/** Número do WhatsApp da loja. */
export const STORE_CONTACT: Extra<string> = {
  path: "/api/store-contact",
  cacheKey: "fausto_store_contact_v1",
  empty: DEFAULT_WHATSAPP,
  parse: parseStoreContact,
}

function readCache<T>({ cacheKey, parse, empty }: Extra<T>): T {
  try {
    const stored = localStorage.getItem(cacheKey)
    return (stored && parse(JSON.parse(stored))) || empty
  } catch {
    return empty
  }
}

/** `catalogReady`: o catálogo já veio da API. Antes disso ela pode estar acordando, e o pedido só falharia. */
export function useHomeExtra<T>(extra: Extra<T>, catalogReady: boolean): T {
  const [value, setValue] = useState(() => readCache(extra))

  useEffect(() => {
    if (!catalogReady) return
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(`${API_URL}${extra.path}`, { signal: controller.signal })
        if (!response.ok) return
        const body: unknown = await response.json()
        const next = extra.parse(body)
        if (next === null || controller.signal.aborted) return
        setValue(next)
        localStorage.setItem(extra.cacheKey, JSON.stringify(body))
      } catch {
        // Sem rede, resposta estranha ou storage bloqueado: fica o que já estava na tela
      }
    })()
    return () => controller.abort()
  }, [extra, catalogReady])

  return value
}

/**
 * Mais vendidos da loja: `GET /api/product/best-sellers` devolve só os IDs, do primeiro ao último. É um extra da
 * página inicial: se falhar (ou se a API ainda não tiver a rota), a loja segue sem a seção, sem avisar o cliente.
 *
 * A última classificação fica em `localStorage`, para a seção aparecer junto com o catálogo do cache.
 */
import { useEffect, useState } from "react"
import { API_URL } from "@/lib/api"

export const BEST_SELLERS_CACHE_KEY = "fausto_best_sellers_v1"

const parseIds = (value: unknown): string[] | null =>
  Array.isArray(value) && value.every((id) => typeof id === "string") ? value : null

function readCache(): string[] {
  try {
    return parseIds(JSON.parse(localStorage.getItem(BEST_SELLERS_CACHE_KEY) ?? "[]")) ?? []
  } catch {
    return []
  }
}

/** `catalogReady`: o catálogo já veio da API. Antes disso ela pode estar acordando, e o pedido só falharia. */
export function useBestSellers(catalogReady: boolean): string[] {
  const [ids, setIds] = useState<string[]>(readCache)

  useEffect(() => {
    if (!catalogReady) return
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(`${API_URL}/api/product/best-sellers`, { signal: controller.signal })
        if (!response.ok) return
        const next = parseIds(((await response.json()) as { productIds?: unknown } | null)?.productIds)
        if (!next || controller.signal.aborted) return
        setIds(next)
        localStorage.setItem(BEST_SELLERS_CACHE_KEY, JSON.stringify(next))
      } catch {
        // Sem rede, resposta estranha ou storage bloqueado: fica o que já estava na tela
      }
    })()
    return () => controller.abort()
  }, [catalogReady])

  return ids
}

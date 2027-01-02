import { useEffect, useRef } from "react"
import type { CartItem, Product } from "@/lib/types"
import { API_URL } from "@/lib/api"
import { knownStock, type StockChange } from "@/lib/stock"
import { getCart, saveCart } from "@/lib/store"

/** Confere a sacola com o catálogo: dados atuais, quantidade até o que há, e fora dela o que acabou ou saiu da loja. */
export function reconcileCart(cart: CartItem[], catalog: Product[]): { cart: CartItem[]; changes: StockChange[] } {
  const byId = new Map(catalog.map((p) => [p.id, p]))
  const changes: StockChange[] = []
  const reconciled = cart.flatMap((item) => {
    const live = byId.get(item.product.id)
    const available = live ? knownStock(live) ?? Infinity : 0
    if (available < item.quantity) changes.push({ id: item.product.id, name: item.product.name, available })
    if (!live || available <= 0) return []
    return {
      // as quantidades são citadas porque a API as omite quando há bastante: sem isso, ficaria o limite antigo
      product: { ...item.product, ...live, availableQuantity: live.availableQuantity, stockQuantity: live.stockQuantity },
      quantity: Math.min(item.quantity, available),
    }
  })
  return { cart: reconciled, changes }
}

/** Aplica à sacola o que a API disse ao recusar o pedido por falta de estoque. */
export function applyShortage(cart: CartItem[], shortage: { productId: string; available: number }[]) {
  const left = new Map(shortage.map((s) => [s.productId, s.available]))
  return reconcileCart(cart, cart.map(({ product }) =>
    (left.has(product.id) ? { ...product, inStock: left.get(product.id)! > 0, availableQuantity: left.get(product.id) } : product)))
}

/** Busca o catálogo e confere a sacola a cada mudança de `triggerKey`. */
export function useCartReconciliation(
  setCart: (items: CartItem[]) => void,
  triggerKey: unknown,
  onStockChanges: (changes: StockChange[]) => void,
) {
  const isFetching = useRef(false)

  useEffect(() => {
    if (isFetching.current || getCart().length === 0) return
    isFetching.current = true

    fetch(`${API_URL}/api/product`)
      .then((r) => r.json())
      .then((data: { content: Product[] }) => {
        // lida agora, e não antes da busca: a API pode demorar, e a pessoa continua mexendo na sacola
        const { cart, changes } = reconcileCart(getCart(), data.content)
        saveCart(cart)
        setCart(cart)
        if (changes.length > 0) onStockChanges(changes)
      })
      .catch(() => {
        // Sem rede ou resposta inesperada: a sacola fica como está
      })
      .finally(() => {
        isFetching.current = false
      })
  }, [triggerKey]) // eslint-disable-line react-hooks/exhaustive-deps
}

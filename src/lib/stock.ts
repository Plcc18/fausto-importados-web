import type { Product } from "@/lib/types"

/** Teto por produto quando a loja não sabe quanto há. */
const MAX_QUANTITY = 99

/**
 * Quantas unidades há, se a loja souber: a API só informa quando restam poucas (`availableQuantity`); o total exato
 * (`stockQuantity`) só chega ao painel. `undefined` = há mais, e quem confere é a criação do pedido.
 */
export const knownStock = (p: Product): number | undefined => (p.inStock ? p.availableQuantity ?? p.stockQuantity ?? undefined : 0)

export const quantityLimit = (p: Product) => knownStock(p) ?? MAX_QUANTITY

export const isSoldOut = (p: Product) => quantityLimit(p) <= 0

export const units = (count: number) => (count === 1 ? "1 unidade" : `${count} unidades`)

/** O que mudou na sacola por falta de estoque. `available` 0 = acabou, e o produto saiu dela. */
export interface StockChange {
  id: string
  name: string
  available: number
}

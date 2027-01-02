import { describe, expect, it } from "vitest"
import type { Product } from "@/lib/types"
import { applyShortage, reconcileCart } from "./useCartReconciliation"

const product = (id: string, extra: Partial<Product> = {}) => ({ id, name: id, price: 100, inStock: true, ...extra }) as Product
const line = (p: Product, quantity: number) => ({ product: p, quantity })
const summary = ({ cart, changes }: ReturnType<typeof reconcileCart>) =>
  [cart.map((i) => [i.product.id, i.quantity]), changes.map((c) => [c.name, c.available])]

describe("sacola conferida com o catálogo", () => {
  it("reduz ao que há, tira o que acabou ou saiu da loja e diz o que mudou", () => {
    const cart = ["ok", "pouco", "acabou", "saiu"].map((id) => line(product(id), 3))
    const catalog = [product("ok"), product("pouco", { availableQuantity: 1 }), product("acabou", { inStock: false })]
    expect(summary(reconcileCart(cart, catalog))).toEqual([[["ok", 3], ["pouco", 1]], [["pouco", 1], ["acabou", 0], ["saiu", 0]]])
  })

  it("atualiza o preço, e o limite antigo some quando o estoque é reposto", () => {
    const { cart, changes } = reconcileCart([line(product("a", { availableQuantity: 1 }), 1)], [product("a", { price: 120 })])
    expect([cart[0].product.price, cart[0].product.availableQuantity, changes]).toEqual([120, undefined, []])
  })

  it("aplica a recusa da API só aos produtos citados", () => {
    const cart = [line(product("a"), 2), line(product("b"), 2), line(product("c"), 2)]
    expect(summary(applyShortage(cart, [{ productId: "a", available: 1 }, { productId: "b", available: 0 }])))
      .toEqual([[["a", 1], ["c", 2]], [["a", 1], ["b", 0]]])
  })
})

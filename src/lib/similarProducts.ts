import { sortProducts } from "@/lib/showcase"
import type { Product } from "@/lib/types"

const families = (p: Product) => (p.olfactiveFamily ?? "").toLowerCase().split(",").map((f) => f.trim()).filter(Boolean)

/** Unissex combina com os dois; feminino e masculino só se sugerem entre si quando não há outra opção. */
function genderScore(a: Product, b: Product): number {
  const [left, right] = [a.category.toLowerCase(), b.category.toLowerCase()]
  if (left === right) return 4
  return left === "unissex" || right === "unissex" ? 3 : -10
}

/** Parecidos com o produto: do mesmo tipo, à venda, por gênero, famílias em comum e marca. Empates, pela relevância. */
export function similarProducts(products: readonly Product[], product: Product, rankedIds: readonly string[], limit: number): Product[] {
  const wanted = new Set(families(product))
  const score = (p: Product) =>
    genderScore(product, p) + 2 * families(p).filter((f) => wanted.has(f)).length + (p.brand === product.brand ? 1 : 0)
  const candidates = products.filter((p) => p.id !== product.id && p.inStock && Boolean(p.bodySplash) === Boolean(product.bodySplash))
  return sortProducts(candidates, "relevance", { rankedIds }).sort((a, b) => score(b) - score(a)).slice(0, limit)
}

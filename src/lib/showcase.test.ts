import { describe, expect, it } from "vitest"
import type { Product } from "./types"
import { bestSellersSection, compareNewest, defaultOrder, featuredSection, launchSection, sortByRanking } from "./showcase"

const product = (id: string, day: number, extra: Partial<Product> = {}) =>
  ({ id, name: id, brand: "Marca", price: 10, inStock: true, featured: false, createdAt: `2026-08-0${day}T10:00:00.123`, ...extra }) as Product
const ids = (list: Product[]) => list.map((p) => p.id)

describe("featuredSection", () => {
  it("sem destaque marcado, ou só com esgotados, não há seção", () => {
    expect(featuredSection([product("a", 1)])).toBeNull()
    expect(featuredSection([product("a", 1, { featured: true, inStock: false })])).toBeNull()
  })

  it("traz todos os destaques, do mais novo ao mais antigo", () => {
    const section = featuredSection([1, 2, 3, 4, 5].map((d) => product(`p${d}`, d, { featured: true })))!
    expect(ids(section.products)).toEqual(["p5", "p4", "p3", "p2", "p1"])
  })
})

describe("mais vendidos", () => {
  const list = [1, 2, 3, 4, 5, 6].map((d) => product(`p${d}`, d))

  it("segue a ordem da API e ignora IDs fora do catálogo", () => {
    expect(ids(bestSellersSection(list, ["p3", "fora", "p1", "p6", "p2", "p4"])!.products)).toEqual(["p3", "p1", "p6", "p2", "p4"])
  })

  it("com menos de 4 disponíveis, não há seção (esgotado não conta)", () => {
    expect(bestSellersSection(list, ["p1", "p2", "p3"])).toBeNull()
    const soldOut = list.map((p) => (p.id === "p4" ? { ...p, inStock: false } : p))
    expect(bestSellersSection(soldOut, ["p1", "p2", "p3", "p4"])).toBeNull()
  })

  it("a ordenação põe os classificados na frente e mantém a ordem dos demais", () => {
    expect(ids(sortByRanking(list, ["p5", "p2"]))).toEqual(["p5", "p2", "p1", "p3", "p4", "p6"])
  })
})

describe("novidades", () => {
  const list = [product("a", 1), product("b", 2, { inStock: false }), product("c", 3)]
  const launch = (id: string, productIds: string[]) => ({ id, title: `Novidade ${id}`, productIds })

  it("usa o nome e a ordem do painel, sem esgotados nem produtos fora do catálogo", () => {
    const section = launchSection(list, launch("x", ["c", "b", "fora", "a"]))!
    expect(section).toMatchObject({ title: "Novidade x", slug: "novidade-x", isLaunch: true, wide: false })
    expect(ids(section.products)).toEqual(["c", "a"])
    expect(launchSection(list, launch("x", ["b"]))).toBeNull()
  })

  it("com um produto disponível só, o card é largo", () => {
    expect(launchSection(list, launch("x", ["b", "a"]))!.wide).toBe(true)
  })
})

describe("defaultOrder", () => {
  it("marca e nome de A a Z, sem diferenciar maiúscula nem acento, e com os números em ordem", () => {
    const list = [
      product("1", 1, { brand: "Zimaya", name: "Rabab" }),
      product("2", 3, { brand: "lattafa", name: "Yara 10" }),
      product("3", 2, { brand: "Lattafa ", name: "Yara 2" }),
      product("4", 2, { brand: "Lattafa", name: "Ásad" }),
      product("5", 2, { brand: "Armaf", name: "Club" }),
    ]
    expect(ids(defaultOrder(list, null))).toEqual(["5", "4", "3", "2", "1"])
  })

  it("esgotados no fim, também de A a Z; o do link compartilhado antes de todos", () => {
    const list = [
      product("a", 1, { inStock: false }), product("d", 1), product("b", 1, { stockQuantity: 0 }), product("c", 1),
    ]
    expect(ids(defaultOrder(list, null))).toEqual(["c", "d", "a", "b"])
    expect(ids(defaultOrder(list, "b"))).toEqual(["b", "c", "d", "a"])
  })
})

it("compareNewest: sem data (cache antigo), vai para o fim, na ordem em que veio", () => {
  const noDate = [product("x", 1, { createdAt: undefined }), product("y", 1, { createdAt: undefined })]
  expect(ids([...noDate, product("velho", 1)].sort(compareNewest))).toEqual(["velho", "x", "y"])
})

import { describe, expect, it } from "vitest"
import type { Product } from "./types"
import { bestSellersSection, compareNewest, featuredSection, launchSection, sortProducts, type SortKey } from "./showcase"

const product = (id: string, day: number, extra: Partial<Product> = {}) =>
  ({ id, name: id, brand: "Marca", price: 10, inStock: true, featured: false, createdAt: `2026-08-0${day}T10:00:00.123`, ...extra }) as Product
const ids = (list: Product[]) => list.map((p) => p.id)

describe("featuredSection", () => {
  it("sem destaque marcado, ou só com esgotados, não há seção", () => {
    expect(featuredSection([product("a", 1)], [])).toBeNull()
    expect(featuredSection([product("a", 1, { featured: true, inStock: false })], [])).toBeNull()
  })

  it("traz todos os destaques: os mais vendidos primeiro e os outros do mais novo ao mais antigo", () => {
    const list = [1, 2, 3, 4, 5].map((d) => product(`p${d}`, d, { featured: true }))
    expect(ids(featuredSection(list, [])!.products)).toEqual(["p5", "p4", "p3", "p2", "p1"])
    expect(ids(featuredSection(list, ["p2", "fora", "p4"])!.products)).toEqual(["p2", "p4", "p5", "p3", "p1"])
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

describe("sortProducts", () => {
  const sorted = (list: Product[], key: SortKey, rankedIds: string[] = [], firstId: string | null = null) =>
    ids(sortProducts(list, key, { rankedIds, firstId }))

  it("relevância: destaques, mais vendidos, o resto de A a Z e esgotados no fim", () => {
    const list = [
      product("a", 1), product("b", 1), product("c", 1), product("vendido2", 1), product("vendido1", 1),
      product("destaqueVelho", 1, { featured: true }), product("destaqueNovo", 2, { featured: true }),
      product("destaqueEsgotado", 3, { featured: true, inStock: false }), product("semEstoque", 1, { stockQuantity: 0 }),
    ]
    expect(sorted(list, "relevance", ["vendido1", "vendido2", "semEstoque"])).toEqual([
      "destaqueNovo", "destaqueVelho", "vendido1", "vendido2", "a", "b", "c", "destaqueEsgotado", "semEstoque",
    ])
    // sem vendas, os vendidos voltam ao A a Z
    expect(sorted(list, "relevance").slice(0, 7)).toEqual(["destaqueNovo", "destaqueVelho", "a", "b", "c", "vendido1", "vendido2"])
  })

  it("sem destaques nem vendas: marca e nome de A a Z, sem diferenciar maiúscula nem acento, e com os números em ordem", () => {
    const list = [
      product("1", 1, { brand: "Zimaya", name: "Rabab" }),
      product("2", 3, { brand: "lattafa", name: "Yara 10" }),
      product("3", 2, { brand: "Lattafa ", name: "Yara 2" }),
      product("4", 2, { brand: "Lattafa", name: "Ásad" }),
      product("5", 2, { brand: "Armaf", name: "Club" }),
    ]
    expect(sorted(list, "relevance")).toEqual(["5", "4", "3", "2", "1"])
  })

  it("o produto do link compartilhado abre a relevância, mesmo esgotado, e não interfere nas outras", () => {
    const list = [product("a", 1, { featured: true }), product("b", 1), product("c", 1, { inStock: false })]
    expect(sorted(list, "relevance", [], "c")).toEqual(["c", "a", "b"])
    expect(sorted(list, "name", [], "c")).toEqual(["a", "b", "c"])
  })

  it.each<[SortKey, string[]]>([
    ["best_sellers", ["c", "a", "b", "esgotado"]],
    ["newest", ["b", "c", "a", "esgotado"]],
    ["price_asc", ["c", "a", "b", "esgotado"]],
    ["price_desc", ["a", "b", "c", "esgotado"]],
    ["name", ["b", "a", "c", "esgotado"]],
  ])("%s: esgotado no fim, e empate na ordem da relevância", (key, expected) => {
    const list = [
      product("esgotado", 9, { price: 1, name: "0", inStock: false }),
      product("b", 3, { price: 20, name: "Alfa" }), product("a", 1, { price: 20, name: "Beta", featured: true }), product("c", 2, { price: 10, name: "Gama" }),
    ]
    expect(sorted(list, key, ["esgotado", "c"])).toEqual(expected)
  })

  it("não altera a lista recebida", () => {
    const list = [product("b", 1), product("a", 1)]
    sorted(list, "relevance")
    expect(ids(list)).toEqual(["b", "a"])
  })
})

it("compareNewest: sem data (cache antigo), vai para o fim, na ordem em que veio", () => {
  const noDate = [product("x", 1, { createdAt: undefined }), product("y", 1, { createdAt: undefined })]
  expect(ids([...noDate, product("velho", 1)].sort(compareNewest))).toEqual(["velho", "x", "y"])
})

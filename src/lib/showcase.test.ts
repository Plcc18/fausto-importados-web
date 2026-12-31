import { describe, expect, it } from "vitest"
import type { Product } from "./types"
import { allLaunches, bestSellersSection, compareNewest, defaultOrder, featuredSection, launchSection, shownInCollections, sortByRanking } from "./showcase"

const product = (id: string, day: number, extra: Partial<Product> = {}) =>
  ({ id, name: id, price: 10, inStock: true, featured: false, createdAt: `2026-08-0${day}T10:00:00.123`, ...extra }) as Product
const ids = (list: Product[]) => list.map((p) => p.id)
const NONE = new Set<string>()

describe("featuredSection", () => {
  it("sem destaque marcado, ou só com esgotados, não há seção", () => {
    expect(featuredSection([product("a", 1)], NONE)).toBeNull()
    expect(featuredSection([product("a", 1, { featured: true, inStock: false })], NONE)).toBeNull()
  })

  it("mostra 4, do mais novo ao mais antigo; o \"Ver todos\" tem todos", () => {
    const section = featuredSection([1, 2, 3, 4, 5].map((d) => product(`p${d}`, d, { featured: true })), NONE)!
    expect(ids(section.preview)).toEqual(["p5", "p4", "p3", "p2"])
    expect(section.products).toHaveLength(5)
  })

  it("não repete o que a campanha já mostra, mas o mantém no \"Ver todos\"", () => {
    const list = [product("a", 1, { featured: true }), product("b", 2, { featured: true })]
    const section = featuredSection(list, new Set(["b"]))!
    expect(ids(section.preview)).toEqual(["a"])
    expect(ids(section.products)).toEqual(["b", "a"])
    expect(featuredSection(list, new Set(["a", "b"]))).toBeNull()
  })
})

describe("mais vendidos", () => {
  const list = [1, 2, 3, 4, 5, 6].map((d) => product(`p${d}`, d))

  it("segue a ordem da API e ignora IDs fora do catálogo", () => {
    expect(ids(bestSellersSection(list, ["p3", "fora", "p1", "p6", "p2", "p4"], NONE)!.preview)).toEqual(["p3", "p1", "p6", "p2"])
  })

  it("não repete o que já apareceu acima: o próximo da lista entra no lugar", () => {
    const section = bestSellersSection(list, ["p3", "p1", "p6", "p2", "p4"], new Set(["p3"]))!
    expect(ids(section.preview)).toEqual(["p1", "p6", "p2", "p4"])
    expect(ids(section.products)[0]).toBe("p3")
  })

  it("com menos de 4 disponíveis, não há seção (esgotado não conta)", () => {
    expect(bestSellersSection(list, ["p1", "p2", "p3"], NONE)).toBeNull()
    const soldOut = list.map((p) => (p.id === "p4" ? { ...p, inStock: false } : p))
    expect(bestSellersSection(soldOut, ["p1", "p2", "p3", "p4"], NONE)).toBeNull()
  })

  it("a ordenação põe os classificados na frente e mantém a ordem dos demais", () => {
    expect(ids(sortByRanking(list, ["p5", "p2"]))).toEqual(["p5", "p2", "p1", "p3", "p4", "p6"])
  })
})

describe("novidades", () => {
  const list = [product("a", 1), product("b", 2, { inStock: false }), product("c", 3)]
  const launch = (id: string, productIds: string[]) => ({ id, title: `Novidade ${id}`, productIds })

  it("usa o nome e a ordem do painel, sem esgotados nem produtos fora do catálogo", () => {
    const section = launchSection(list, launch("x", ["c", "b", "fora", "a"]), NONE)!
    expect(section).toMatchObject({ title: "Novidade x", slug: "novidade-x" })
    expect(ids(section.preview)).toEqual(["c", "a"])
    expect(launchSection(list, launch("x", ["b"]), NONE)).toBeNull()
  })

  it("juntas, não repetem produto; sem nenhum disponível, null", () => {
    expect(ids(allLaunches(list, [launch("x", ["c"]), launch("y", ["a", "c"])])!.products)).toEqual(["c", "a"])
    expect(allLaunches(list, [])).toBeNull()
  })
})

it("shownInCollections conta só os 4 que cada coleção mostra", () => {
  const products = [1, 2, 3, 4, 5].map((d) => product(`p${d}`, d))
  expect([...shownInCollections([{ title: "x", slug: "x", products }])]).toEqual(["p1", "p2", "p3", "p4"])
})

describe("defaultOrder", () => {
  const list = [product("velho", 1), product("novo", 3), product("meio", 2)]

  it("mais novos primeiro, já mostrados no fim, sem perder ninguém", () => {
    expect(ids(defaultOrder(list, NONE, null))).toEqual(["novo", "meio", "velho"])
    expect(ids(defaultOrder(list, new Set(["novo"]), null))).toEqual(["meio", "velho", "novo"])
  })

  it("o produto do link compartilhado vem primeiro, mesmo já mostrado acima", () => {
    expect(ids(defaultOrder(list, new Set(["velho"]), "velho"))).toEqual(["velho", "novo", "meio"])
  })

  it("sem data (cache antigo): vai para o fim, na ordem em que veio", () => {
    const noDate = [product("x", 1, { createdAt: undefined }), product("y", 1, { createdAt: undefined })]
    expect(ids([...noDate, list[0]].sort(compareNewest))).toEqual(["velho", "x", "y"])
  })
})

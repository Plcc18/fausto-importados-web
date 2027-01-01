import { describe, expect, it } from "vitest"
import { searchProducts } from "./productSearch"
import { sortProducts } from "./showcase"
import type { Product } from "./types"

const make = (name: string, brand: string, category: string, olfactiveFamily: string, description: string, extra: Partial<Product> = {}) =>
  ({ id: name, name, brand, category, olfactiveFamily, description, price: 100, size: "100", image: "", inStock: true, ...extra }) as unknown as Product

const catalog = [
  make("Asad", "Lattafa", "UNISSEX", "ORIENTAL", "Abre com pimenta-preta e termina em baunilha."),
  make("Yara", "Lattafa", "FEMININO", "ORIENTAL,GOURMAND", "Notas de orquídea e tangerina."),
  make("Qaa'ed", "Lattafa", "UNISSEX", "AMADEIRADO", "Inspirado no Velvet Desert Oud."),
  make("Salvo Intense", "Maison Alhambra", "MASCULINO", "CITRICO", "Inspirado no Dior Sauvage. Para quem já usou um feminino."),
  make("Vodka Love", "Paris Elysée", "FEMININO", "FLORAL,FRUTADO", "Fragrância doce, com notas cítricas."),
  make("Billion", "Paris Elysée", "MASCULINO", "AMADEIRADO", "Inspirado em 1 Million, de Paco Rabanne."),
  make("Brioche Vanille", "Lattafa", "UNISSEX", "ORIENTAL", "Bergamota e pão amanteigado."),
  make("Brisa", "Nautica", "FEMININO", "AQUATICO", "Leve.", { bodySplash: true }),
]
/** Os encontrados, do que mais combina para o que menos combina. */
function search(term: string) {
  const { scores, correction } = searchProducts(catalog, term)
  const found = sortProducts(catalog.filter((p) => scores.has(p.id)), "relevance", { rankedIds: [], scores })
  return { names: found.map((p) => p.name), correction }
}

describe("busca da loja", () => {
  it.each<[string, string[], string | null]>([
    ["lataffa", ["Asad", "Brioche Vanille", "Qaa'ed", "Yara"], "Lattafa"],
    ["lattafa asad", ["Asad"], null],
    ["asad lattafa", ["Asad"], null],
    ["cítrico", ["Salvo Intense", "Vodka Love"], null],
    ["paris elysee", ["Billion", "Vodka Love"], null],
    ["baunilha", ["Brioche Vanille", "Asad"], null],
    ["perfume arabe", ["Asad", "Brioche Vanille", "Qaa'ed", "Yara", "Salvo Intense"], null],
    ["perfume feminino doce", ["Yara", "Vodka Love"], null],
    ["iara", ["Yara"], "Yara"],
    ["sauvage", ["Salvo Intense"], null],
  ])("os casos do plano: %s", (term, names, correction) => expect(search(term)).toEqual({ names, correction }))

  it("nome pesa mais que descrição", () => {
    expect(search("oud").names).toEqual(["Qaa'ed"])
    expect(search("vanilla").names).toEqual(["Brioche Vanille", "Asad"])
  })

  it("gênero vale o do cadastro, e não o citado na descrição", () => {
    for (const term of ["feminino", "femininas", "para mulher"]) expect(search(term).names, term).toEqual(["Yara", "Brisa", "Vodka Love"])
  })

  it("apelidos e escrita junta", () => {
    expect(search("one million").names).toEqual(["Billion"])
    for (const term of ["body splash", "bodysplash", "BODY-SPLASH"]) expect(search(term).names, term).toEqual(["Brisa"])
    for (const term of ["qaaed", "QAA’ED"]) expect(search(term).names, term).toEqual(["Qaa'ed"])
  })

  it("acompanha a digitação, mesmo com erro no começo da palavra", () => {
    expect(search("vod").names).toEqual(["Vodka Love"])
    expect(search("lataf").correction).toBe("Lattafa")
  })

  it("só corrige a palavra que não existe, e mostra a busca inteira corrigida", () => {
    expect(search("perfume lataffa assad")).toEqual({ names: ["Asad"], correction: "perfume Lattafa Asad" })
  })

  it.each(["malbec", "chanel", "lattafa sauvage", "zzz", "???"])("o que a loja não tem não vira outra coisa: %s", (term) =>
    expect(search(term)).toEqual({ names: [], correction: null }))

  it("marca cadastrada como \"Lataffa\" não esconde o resto da Lattafa", () => {
    const products = [...catalog, make("Body Spray", "Lataffa", "MASCULINO", "ORIENTAL", "Leve.")]
    for (const term of ["lataffa", "lattafa"]) expect(searchProducts(products, term).scores.size, term).toBe(5)
    expect(searchProducts(products, "lataffa").correction).toBe("Lattafa")
  })

  it("só \"perfume\", ou nada, mostra todos", () => {
    for (const term of ["", "  ", "perfume", "perfumes de"]) expect(search(term).names, term).toHaveLength(catalog.length)
  })

  it("esgotado fica no fim, por mais que combine", () => {
    const products = [{ ...catalog[6], inStock: false }, catalog[0]]
    const { scores } = searchProducts(products, "baunilha")
    expect(sortProducts(products, "relevance", { rankedIds: [], scores }).map((p) => p.name)).toEqual(["Asad", "Brioche Vanille"])
  })

  it("cadastro com campo faltando (cache antigo) não derruba a busca", () => {
    const old = { ...catalog[0], description: undefined, olfactiveFamily: null } as unknown as Product
    expect(searchProducts([old], "asad").scores.size).toBe(1)
  })
})

import { describe, expect, it } from "vitest"
import { discountPercent, isOnSale, originalPriceProblem } from "./pricing"

describe("isOnSale", () => {
  it.each([
    [{ price: 200, originalPrice: 260 }, true],
    [{ price: 200, originalPrice: 200 }, false], // igual: nada a riscar
    [{ price: 300, originalPrice: 250 }, false], // dado antigo fora da regra
    [{ price: 200 }, false],
    [{ price: 200, originalPrice: null }, false],
    [{ price: 200, originalPrice: "" as const }, false], // campo vazio do formulário
    [{ price: 200, originalPrice: Number.NaN }, false],
    [{ price: 200, originalPrice: 0 }, false],
  ])("%j → %s", (product, expected) => {
    expect(isOnSale(product)).toBe(expected)
  })
})

describe("originalPriceProblem", () => {
  it("vazio (ou 0, que o painel sempre salvou como vazio) é válido: produto sem promoção", () => {
    expect(originalPriceProblem(200, 0)).toBeNull()
    expect(originalPriceProblem(200, "")).toBeNull()
    expect(originalPriceProblem(200, null)).toBeNull()
    expect(originalPriceProblem(200, undefined)).toBeNull()
  })

  it("maior que o preço é válido; igual ou menor, não", () => {
    expect(originalPriceProblem(200, 260)).toBeNull()
    expect(originalPriceProblem(200, 200)).toMatch(/precisa ser maior/)
    expect(originalPriceProblem(200, 150)).toMatch(/precisa ser maior/)
  })

  it("sem preço ainda, não acusa o preço original (o campo de preço é obrigatório por conta própria)", () => {
    expect(originalPriceProblem("", 150)).toBeNull()
  })
})

describe("discountPercent", () => {
  it("arredonda para baixo, para nunca prometer mais do que o desconto real", () => {
    expect(discountPercent({ price: 85, originalPrice: 100 })).toBe(15)
    expect(discountPercent({ price: 84.5, originalPrice: 100 })).toBe(15) // 15,5% → 15
    expect(discountPercent({ price: 90, originalPrice: 100 })).toBe(10)
    expect(discountPercent({ price: 80, originalPrice: 100 })).toBe(20) // sem erro de ponto flutuante
    expect(discountPercent({ price: 70.1, originalPrice: 100 })).toBe(29)
  })

  it("menos de 1%, sem promoção ou preço original inválido: null (o selo fica só \"Oferta\")", () => {
    expect(discountPercent({ price: 99.5, originalPrice: 100 })).toBeNull()
    expect(discountPercent({ price: 100, originalPrice: 100 })).toBeNull()
    expect(discountPercent({ price: 100 })).toBeNull()
    expect(discountPercent({ price: 100, originalPrice: "" })).toBeNull()
    expect(discountPercent({ price: 100, originalPrice: 80 })).toBeNull()
  })
})

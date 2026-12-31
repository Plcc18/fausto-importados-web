import { describe, expect, it } from "vitest"
import { isOnSale, originalPriceProblem } from "./pricing"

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

// @vitest-environment jsdom
/** Card da loja: o que aparece na foto, nos selos e na linha de detalhes. */
import { afterEach, expect, it } from "vitest"
import { cleanup, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import type { Product } from "@/lib/types"
import { ProductCard } from "./ProductCard"

afterEach(cleanup)

const product = {
  id: "p1", name: "Yara", brand: "Lattafa", description: "d", price: 1299.9, image: "/x.png", category: "FEMININO",
  size: "100", inStock: true, olfactiveFamily: "floral, doce",
} as unknown as Product

function card(extra: Partial<Product> = {}, props: { isNew?: boolean; campaignBadge?: string } = {}) {
  cleanup()
  const { container } = render(
    <MemoryRouter><ProductCard product={{ ...product, ...extra }} onAddToCart={() => true} onToggleFavorite={() => {}} {...props} /></MemoryRouter>,
  )
  return { text: container.textContent!.replace(/\u00a0/g, " "), badges: [...container.querySelectorAll("[data-slot=badge]")].map((b) => b.textContent) }
}

it("detalhes só com tamanho e gênero; sem estoque nem família", () => {
  const { text } = card({ stockQuantity: 2 })
  expect(screen.getByText("100ml · Feminino")).toBeTruthy()
  expect(text).not.toMatch(/floral|estoque|Últimas/i)
  expect(text).toContain("R$ 1.299,90")
})

it("na foto, só o coração: compartilhar fica na página do produto", () => {
  card()
  const buttons = screen.getAllByRole("button").map((b) => b.title || b.textContent)
  expect(buttons).toEqual(["Salvar nos favoritos", "Adicionar"])
})

it("no máximo 2 selos: o da campanha e um entre desconto, \"Novo\" e Body Splash, nessa prioridade", () => {
  const all = { originalPrice: 2000, bodySplash: true }
  const discount = "Oferta, 35% de desconto-35%"
  expect(card(all, { isNew: true, campaignBadge: "Natal" }).badges).toEqual([discount, "Natal"])
  expect(card(all, { isNew: true }).badges).toEqual([discount])
  expect(card({ bodySplash: true }, { isNew: true }).badges).toEqual(["Novo"])
  expect(card({ bodySplash: true }).badges).toEqual(["Body Splash"])
  expect(card().badges).toEqual([])
  expect(card({ ...all, inStock: false }, { isNew: true, campaignBadge: "Natal" }).badges).toEqual(["Natal", "Esgotado"])
})

it("o preço antigo fica na mesma linha do novo, e o leitor de tela diz qual é", () => {
  card({ originalPrice: 2000 })
  const old = screen.getByText(/2\.000,00/)
  expect(within(old).getByText("Antes:")).toBeTruthy()
  expect(old.parentElement!.textContent).toContain("1.299,90")
})

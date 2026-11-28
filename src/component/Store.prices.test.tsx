// @vitest-environment jsdom
/**
 * T35: campanha nunca mexe em preço. Com e sem campanha no ar, a loja mostra os mesmos preços, os mesmos selos
 * "Oferta", o mesmo resultado no filtro "Promoções" e o mesmo total no carrinho. A campanha só destaca produtos.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import type { ActiveCampaignView } from "@/lib/campaign/useActiveCampaign"
import type { StoreCampaign } from "@/lib/campaign/types"

const campaignState = vi.hoisted(() => ({ current: { status: "ready", campaign: null } as ActiveCampaignView }))
vi.mock("@/lib/campaign/useActiveCampaign", () => ({ useActiveCampaign: () => campaignState.current }))

const { Store } = await import("./Store")

const base = {
  description: "Notas", image: "/x.png", category: "MASCULINO", size: "100", inStock: true, stockQuantity: 5,
  olfactiveFamily: "floral",
}
const products = [
  { ...base, id: "p1", name: "Sauvage", brand: "Dior", price: 200, originalPrice: 260 }, // em promoção
  { ...base, id: "p2", name: "Aventus", brand: "Creed", price: 100 }, // sem preço original
  { ...base, id: "p3", name: "Baccarat", brand: "MFK", price: 300, originalPrice: 250 }, // dado antigo fora da regra
]
const NAMES = products.map((p) => p.name)

const campaign: StoreCampaign = {
  id: "c1",
  type: "BLACK_FRIDAY",
  theme: null,
  content: { topBar: { text: "Black Friday", link: null }, hero: null, promoImages: [], decorations: [] },
  collections: [{ title: "Ofertas Black Friday", slug: "ofertas", position: 0, productIds: ["p3", "p2", "p1"] }],
}

const vitrine = () => document.getElementById("colecao")!

/** O card de um produto: o bloco em volta do nome que tem a foto (onde fica o selo) e o botão "Adicionar". */
function cardsOf(name: string, root: HTMLElement = document.body): HTMLElement[] {
  return within(root).getAllByText(name).map((node) => {
    let el: HTMLElement | null = node
    while (el && !(el.querySelector("img") && within(el).queryByRole("button", { name: /^Adicionar/ }))) el = el.parentElement
    return el!
  })
}
const pricesIn = (card: HTMLElement) => card.textContent!.match(/R\$\s?[\d.]+,\d{2}/g) ?? []
const hasOfferBadge = (card: HTMLElement) => within(card).queryAllByText("Oferta").length > 0

async function renderStore(withCampaign: boolean) {
  campaignState.current = { status: "ready", campaign: withCampaign ? campaign : null }
  render(<MemoryRouter><Store /></MemoryRouter>)
  await act(async () => {})
  await screen.findAllByText("Sauvage")
}

/** O que importa para o cliente, produto a produto, na vitrine e nas seções da campanha. */
function snapshot() {
  return Object.fromEntries(NAMES.map((name) => {
    const cards = cardsOf(name)
    return [name, cards.map((card) => ({ prices: pricesIn(card), offer: hasOfferBadge(card) }))]
  }))
}

async function cartTotal() {
  for (const name of NAMES) fireEvent.click(within(cardsOf(name, vitrine())[0]).getByRole("button", { name: /^Adicionar/ }))
  fireEvent.click(screen.getByRole("button", { name: /3\s*itens/ }))
  const totalLabel = (await screen.findAllByText("Total")).at(-1)!
  return totalLabel.parentElement!.textContent
}

beforeEach(() => {
  localStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ content: structuredClone(products) }) }) as Response))
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false, onchange: null,
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("preços com e sem campanha (T35)", () => {
  it("sem campanha: preço riscado e \"Oferta\" só quando o preço original é maior", async () => {
    await renderStore(false)
    const [sauvage] = cardsOf("Sauvage", vitrine())
    const [aventus] = cardsOf("Aventus", vitrine())
    const [baccarat] = cardsOf("Baccarat", vitrine())

    expect(pricesIn(sauvage)).toEqual(["R$ 200,00", "R$ 260,00"])
    expect(hasOfferBadge(sauvage)).toBe(true)
    expect(pricesIn(aventus)).toEqual(["R$ 100,00"])
    expect(hasOfferBadge(aventus)).toBe(false)
    expect(pricesIn(baccarat)).toEqual(["R$ 300,00"]) // 250 < 300: não é promoção, nada riscado
    expect(hasOfferBadge(baccarat)).toBe(false)
  })

  it("com campanha: todo card de cada produto (vitrine e coleção) mostra os mesmos preços e selos", async () => {
    await renderStore(false)
    const without = snapshot()
    cleanup()

    await renderStore(true)
    const withCampaign = snapshot()

    expect(screen.getByRole("heading", { name: "Ofertas Black Friday" })).toBeTruthy()
    for (const name of NAMES) {
      expect(withCampaign[name].length).toBeGreaterThan(without[name].length) // aparece também na coleção
      for (const card of withCampaign[name]) expect(card).toEqual(without[name][0])
    }
  })

  it.each([false, true])("filtro \"Promoções\" (campanha no ar: %s) mostra só o que está de fato em promoção", async (withCampaign) => {
    await renderStore(withCampaign)

    fireEvent.click(screen.getAllByRole("button", { name: "Promoções" }).at(-1)!)

    expect(within(vitrine()).getAllByText("Sauvage").length).toBeGreaterThan(0)
    expect(within(vitrine()).queryAllByText("Aventus")).toHaveLength(0)
    expect(within(vitrine()).queryAllByText("Baccarat")).toHaveLength(0)
  })

  it("o total do carrinho é o mesmo com e sem campanha (soma dos preços cadastrados)", async () => {
    await renderStore(false)
    const without = await cartTotal()
    cleanup()
    localStorage.clear()

    await renderStore(true)
    const withCampaign = await cartTotal()

    expect(without).toMatch(/R\$\s?600(,00)?$/)
    expect(withCampaign).toBe(without)
  })
})

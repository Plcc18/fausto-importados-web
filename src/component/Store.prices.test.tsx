// @vitest-environment jsdom
/**
 * T35: campanha sem desconto não mexe em preço. Com e sem ela no ar, a loja mostra os mesmos preços, os mesmos selos
 * "Oferta", o mesmo resultado no filtro "Promoções" e o mesmo total no carrinho. A campanha só destaca produtos.
 * T43: com desconto, o preço promocional vale em toda a loja e só enquanto a campanha está no ar.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import type { ReactNode } from "react"
import { MemoryRouter } from "react-router-dom"
import type { ActiveCampaignView } from "@/lib/campaign/useActiveCampaign"
import type { StoreCampaign } from "@/lib/campaign/types"

const campaignState = vi.hoisted(() => ({ current: { status: "ready", campaign: null } as ActiveCampaignView }))
const refreshCampaign = vi.hoisted(() => vi.fn())
vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => campaignState.current,
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: refreshCampaign },
}))

const { Store } = await import("./Store")
const { CatalogPage } = await import("./CatalogPage")
const { ShopProvider } = await import("./ShopProvider")
const { StoreFrame } = await import("./StoreFrame")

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

const vitrine = () => screen.queryByTestId("catalogo") ?? document.body

/** O card de um produto: o bloco em volta do nome que tem a foto (onde fica o selo) e o botão "Adicionar". */
function cardsOf(name: string, root: HTMLElement = document.body): HTMLElement[] {
  return within(root).getAllByText(name).map((node) => {
    let el: HTMLElement | null = node
    while (el && !(el.querySelector("img") && within(el).queryByRole("button", { name: /^Adicionar/ }))) el = el.parentElement
    return el!
  })
}
const pricesIn = (card: HTMLElement) => card.textContent!.replace(/\u00a0/g, " ").match(/R\$\s?[\d.]+,\d{2}/g) ?? []
const hasOfferBadge = (card: HTMLElement) => within(card).queryAllByText(/^Oferta/).length > 0

/** Sem as rotas: o estado da campanha é simulado, e um elemento novo refaz a página quando ele muda. */
const shopWith = (page: ReactNode) => <MemoryRouter><ShopProvider><StoreFrame>{page}</StoreFrame></ShopProvider></MemoryRouter>

async function renderStore(withCampaign: boolean | StoreCampaign, page = <CatalogPage page="perfumes" />) {
  campaignState.current = { status: "ready", campaign: withCampaign === true ? campaign : withCampaign || null }
  const view = render(shopWith(page))
  await act(async () => {})
  await screen.findAllByText("Sauvage")
  return view
}

/** O que importa para o cliente, produto a produto, na vitrine e, na página inicial, nas seções da campanha. */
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
    expect(within(sauvage).getByText("-23%")).toBeTruthy() // 200 de 260: 23,07%, arredondado para baixo
    expect(within(sauvage).getByText("Oferta, 23% de desconto")).toBeTruthy() // o leitor de tela lê por extenso
    expect(pricesIn(aventus)).toEqual(["R$ 100,00"])
    expect(hasOfferBadge(aventus)).toBe(false)
    expect(pricesIn(baccarat)).toEqual(["R$ 300,00"]) // 250 < 300: não é promoção, nada riscado
    expect(hasOfferBadge(baccarat)).toBe(false)
  })

  it("com campanha: todo card de cada produto (lista e coleção) mostra os mesmos preços e selos", async () => {
    await renderStore(false)
    const without = snapshot()
    cleanup()

    await renderStore(true, <><Store /><CatalogPage page="perfumes" /></>)
    const withCampaign = snapshot()

    expect(screen.getByRole("heading", { name: "Ofertas Black Friday" })).toBeTruthy()
    for (const name of NAMES) {
      expect(withCampaign[name].length).toBeGreaterThan(without[name].length) // aparece também na coleção
      for (const card of withCampaign[name]) expect(card).toEqual(without[name][0])
    }
  })

  it.each([false, true])("página \"Promoções\" (campanha no ar: %s) mostra só o que está de fato em promoção", async (withCampaign) => {
    await renderStore(withCampaign, <CatalogPage page="sale" />)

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

describe("preço promocional da campanha (T43)", () => {
  // Aventus: 100 → 79,90. Sauvage: 200 → 150. Baccarat fica fora
  const promo: StoreCampaign = { ...campaign, prices: [{ productId: "p2", price: 79.9 }, { productId: "p1", price: 150 }] }

  const orderBody = () => {
    const call = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith("/api/orders"))!
    return JSON.parse((call[1] as RequestInit).body as string)
  }
  const endCampaign = (view: Awaited<ReturnType<typeof renderStore>>) => {
    campaignState.current = { status: "ready", campaign: null }
    view.rerender(shopWith(<CatalogPage page="perfumes" />))
  }
  const send = () => {
    fireEvent.click(screen.getByRole("button", { name: /finalizar compra/i }))
    fireEvent.change(screen.getByLabelText("Nome completo"), { target: { value: "Maria" } })
    fireEvent.change(screen.getByLabelText(/^WhatsApp/), { target: { value: "85999999999" } })
    fireEvent.click(screen.getByRole("button", { name: "Enviar Pedido pelo WhatsApp" }))
  }

  it("vale em todo card, com o preço cadastrado riscado, o selo e a página \"Promoções\"", async () => {
    await renderStore(promo, <><Store /><CatalogPage page="perfumes" /></>)

    for (const card of cardsOf("Aventus")) {
      expect(pricesIn(card)).toEqual(["R$ 79,90", "R$ 100,00"])
      expect(hasOfferBadge(card)).toBe(true)
    }
    for (const card of cardsOf("Sauvage")) expect(pricesIn(card)).toEqual(["R$ 150,00", "R$ 200,00"])
    for (const card of cardsOf("Baccarat")) expect(pricesIn(card)).toEqual(["R$ 300,00"])

    cleanup()
    await renderStore(promo, <CatalogPage page="sale" />)
    expect(within(vitrine()).getAllByText("Aventus").length).toBeGreaterThan(0)
  })

  it("carrinho e pedido usam o preço promocional; o navegador só guarda o cadastrado", async () => {
    const openWindow = vi.fn()
    vi.stubGlobal("open", openWindow)
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
    await renderStore(promo)

    expect(await cartTotal()).toMatch(/R\$\s?529,90$/) // 150 + 79,90 + 300
    for (const key of Object.keys(localStorage)) expect(localStorage.getItem(key)).not.toContain("79.9")

    send()
    await vi.waitFor(() => expect(openWindow).toHaveBeenCalled())
    expect(orderBody().expectedTotal).toBe(529.9)
    expect(decodeURIComponent(openWindow.mock.calls[0][0] as string)).toMatch(/R\$\s529,90/)
  })

  it("quando a campanha sai do ar, cards e carrinho aberto voltam ao preço normal", async () => {
    const view = await renderStore(promo)
    await cartTotal()

    endCampaign(view)

    expect(screen.getAllByText("Total").at(-1)!.parentElement!.textContent).toMatch(/R\$\s?600,00$/)
    // O carrinho aberto esconde a vitrine das buscas por papel, então confere o texto dela inteira
    expect(vitrine().textContent).toMatch(/R\$\s?100,00/)
    expect(vitrine().textContent).not.toMatch(/79,90|150,00/)
  })

  it("reabrir a loja depois do fim: o carrinho guardado não traz o preço da campanha", async () => {
    await renderStore(promo)
    await cartTotal()
    cleanup()

    await renderStore(false)
    fireEvent.click(screen.getByRole("button", { name: /3\s*itens/ }))
    expect((await screen.findAllByText("Total")).at(-1)!.parentElement!.textContent).toMatch(/R\$\s?600,00$/)
  })

  it("409 price_changed: busca de novo a campanha e o catálogo, e mantém o carrinho", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
    await renderStore(promo)
    await cartTotal()
    const catalogReads = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith("/api/product")).length
    await vi.waitFor(() => expect(catalogReads()).toBeGreaterThan(1)) // a conferência ao abrir o carrinho
    await act(async () => {})
    const before = catalogReads()
    refreshCampaign.mockClear()
    vi.mocked(fetch).mockImplementation(async (url) => String(url).endsWith("/api/orders")
      ? new Response(JSON.stringify({ code: "price_changed" }), { status: 409 })
      : new Response(JSON.stringify({ content: products })))

    send()

    await vi.waitFor(() => expect(refreshCampaign).toHaveBeenCalledTimes(1))
    expect(catalogReads()).toBeGreaterThan(before)
    expect(screen.getByRole("button", { name: /3\s*itens/, hidden: true })).toBeTruthy()
  })
})

// @vitest-environment jsdom
/** Página do produto: compra, dúvida pelo WhatsApp, parecidos, links antigos e produto que não abre. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter, Routes, useLocation } from "react-router-dom"
import { PRODUCTS_CACHE_KEY, RETRY_DELAYS_MS } from "@/lib/useProducts"

vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => ({ status: "ready", campaign: null }),
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const { storeRoutes } = await import("./storeRoutes")

const product = (id: string, name: string, extra: object = {}) => ({
  id, name, brand: "Lattafa", description: `Sobre ${name}`, price: 200, image: "/x.png", category: "FEMININO", size: "100",
  inStock: true, olfactiveFamily: "FLORAL,ORIENTAL", ...extra,
})
const CATALOG = [
  product("yara", "Yara", { originalPrice: 250 }),
  product("asad", "Asad", { category: "MASCULINO" }),
  product("amnia", "Amnia", { category: "UNISSEX", olfactiveFamily: "AMADEIRADO" }),
  product("sabah", "Sabah", { brand: "Al Wataniah" }),
  product("fim", "Acabou", { inStock: false }),
  product("brisa", "Brisa", { bodySplash: true }),
  product("resta2", "Raro", { category: "MASCULINO", brand: "Outra", olfactiveFamily: "FRUTADO", availableQuantity: 2 }),
]

let onIntersect: (entry: { isIntersecting: boolean; boundingClientRect: { top: number } }) => void
function Address() {
  const { pathname, search } = useLocation()
  return <output data-testid="endereco">{pathname + search}</output>
}
const catalogResponse = (content: unknown[]) => ({ ok: true, status: 200, json: async () => ({ content }) }) as Response
const failure = { ok: false, status: 503, json: async () => ({}) } as Response
async function renderAt(path: string, respond: () => Promise<Response> = async () => catalogResponse(CATALOG)) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.endsWith("/api/product") ? respond() : failure)))
  render(<MemoryRouter initialEntries={[path]}><Routes>{storeRoutes}</Routes><Address /></MemoryRouter>)
  await act(async () => {})
}
const address = () => screen.getByTestId("endereco").textContent
const title = () => screen.getByRole("heading", { level: 1 }).textContent
const similar = () => within(screen.getByRole("region", { name: "Você também pode gostar" })).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
const question = (name: string) => {
  const url = new URL(screen.getByRole("link", { name }).getAttribute("href")!)
  return [url.origin, url.searchParams.get("text")]
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: (entries: unknown[]) => void) { onIntersect = (entry) => callback([entry]) }
    observe() {}
    disconnect() {}
  })
})
afterEach(() => {
  vi.useRealTimers()
  cleanup()
  vi.unstubAllGlobals()
})

describe("produto", () => {
  it("mostra o que é preciso para decidir, e compra", async () => {
    await renderAt("/produto/yara")
    expect([title(), document.title]).toEqual(["Yara", "Yara, Lattafa · Fausto Importados"])
    const page = screen.getByRole("main")
    for (const text of ["100ml · Feminino", "Sobre Yara", "Floral", "Oriental", "em até 12x no cartão"]) expect(within(page).getAllByText(text)[0]).toBeTruthy()
    expect(within(page).getAllByText(/R\$\s200,00/).length).toBeGreaterThan(0)
    expect(within(page).getAllByText(/R\$\s250,00/).length).toBeGreaterThan(0)
    expect(screen.getByRole("link", { name: "Perfumes femininos" }).getAttribute("href")).toBe("/perfumes?genero=feminino")

    fireEvent.click(screen.getByRole("button", { name: "Adicionar à sacola" }))
    expect(screen.getByRole("button", { name: /1\s*item/ })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Favoritar" }))
    expect(screen.getByRole("button", { name: "Meus favoritos (1)" })).toBeTruthy()
  })

  it("a quantidade escolhida vai para o carrinho, também pela barra, e volta para 1", async () => {
    await renderAt("/produto/yara")
    const stored = () => JSON.parse(localStorage.getItem("perfumaria_cart")!)[0].quantity
    const less = screen.getByRole("button", { name: "Diminuir a quantidade" }) as HTMLButtonElement
    const more = screen.getByRole("button", { name: "Aumentar a quantidade" })
    expect(less.disabled).toBe(true)
    for (const button of [more, more, less]) fireEvent.click(button)
    fireEvent.click(screen.getByRole("button", { name: "Adicionar à sacola" }))
    expect([stored(), less.disabled]).toEqual([2, true])

    act(() => onIntersect({ isIntersecting: false, boundingClientRect: { top: -80 } }))
    for (let i = 0; i < 2; i++) fireEvent.click(more)
    fireEvent.click(within(screen.getByTestId("barra-de-compra")).getByRole("button", { name: "Adicionar 3" }))
    expect(stored()).toBe(5)
  })

  it("com 2 no estoque: não anuncia, para no limite com o WhatsApp e conta o que já está na sacola", async () => {
    await renderAt("/produto/resta2")
    const stored = () => JSON.parse(localStorage.getItem("perfumaria_cart")!)[0].quantity
    const more = screen.getByRole("button", { name: "Aumentar a quantidade" })
    fireEvent.click(more)
    expect(screen.queryByText(/pronta entrega/)).toBeNull()
    fireEvent.click(more)
    expect(screen.getByText(/Temos 2 unidades à pronta entrega/)).toBeTruthy()
    expect(question("Fale com a gente no WhatsApp")[1]).toContain("Raro")

    const buy = screen.getByRole("button", { name: "Adicionar à sacola" })
    fireEvent.click(buy)
    expect(stored()).toBe(2)
    expect(screen.queryByText(/pronta entrega/)).toBeNull()

    fireEvent.click(buy) // já tem tudo o que há
    expect(stored()).toBe(2)
    fireEvent.click(more)
    expect(screen.getByText(/Você já tem 2 na sacola/)).toBeTruthy()
  })

  it("a dúvida vai para o WhatsApp com o nome e o link do produto", async () => {
    await renderAt("/produto/yara")
    expect(question("Tirar dúvida no WhatsApp")).toEqual([
      "https://wa.me", `Olá! Tenho uma dúvida sobre Yara (Lattafa):\n${window.location.origin}/produto/yara`,
    ])
  })

  it("esgotado: não dá para comprar, mas dá para perguntar quando volta", async () => {
    await renderAt("/produto/fim")
    expect((screen.getByRole("button", { name: "Esgotado" }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByRole("group", { name: "Quantidade" })).toBeNull()
    expect(question("Perguntar quando volta")[1]).toContain("Quando Acabou (Lattafa) volta ao estoque?")
  })

  it("parecidos: mesmo gênero e famílias primeiro, sem esgotado nem o outro tipo; o clique troca de produto", async () => {
    await renderAt("/produto/yara")
    expect(similar()).toEqual(["Sabah", "Amnia", "Asad", "Raro"])
    fireEvent.click(screen.getByRole("link", { name: "Sabah" }))
    expect([address(), title()]).toEqual(["/produto/sabah", "Sabah"])
  })

  it("a barra de compra só aparece depois que o botão principal passa", async () => {
    await renderAt("/produto/yara")
    const bar = screen.getByTestId("barra-de-compra")
    expect(bar.hidden).toBe(true)
    act(() => onIntersect({ isIntersecting: false, boundingClientRect: { top: 900 } })) // ainda está mais abaixo
    expect(bar.hidden).toBe(true)
    act(() => onIntersect({ isIntersecting: false, boundingClientRect: { top: -80 } }))
    expect(bar.hidden).toBe(false)
  })
})

describe("caminhos até o produto", () => {
  it("o nome no card é um link, que o teclado alcança (C27)", async () => {
    await renderAt("/body-splash")
    const link = screen.getByRole("link", { name: "Brisa" })
    expect(link.getAttribute("href")).toBe("/produto/brisa")
    fireEvent.click(link)
    expect(screen.getByText("Body Splash · 100ml · Feminino")).toBeTruthy()
  })

  it("o link antigo (/?produto=) leva à página, sem perder de onde veio a visita", async () => {
    await renderAt("/?produto=asad&utm_source=whatsapp")
    expect([address(), title()]).toEqual(["/produto/asad?utm_source=whatsapp", "Asad"])
  })
})

describe("quando o produto não aparece", () => {
  const cache = (products: unknown[]) => localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), products }))

  it("fora do catálogo: diz que saiu da loja", async () => {
    await renderAt("/produto/nao-existe")
    expect(title()).toBe("Este produto não está mais na loja")
    expect(document.title).toContain("Produto não encontrado")
  })

  it("API acordando: espera, mesmo com um cache que não tem o produto (ele pode ser novo)", async () => {
    cache([CATALOG[1]])
    let answer: (response: Response) => void = () => {}
    await renderAt("/produto/yara", () => new Promise((resolve) => { answer = resolve }))
    expect(screen.getByText("Buscando este produto...")).toBeTruthy()
    await act(async () => answer(catalogResponse(CATALOG)))
    expect(title()).toBe("Yara")
  })

  it("API fora: erro com nova tentativa; com o produto no cache, a página abre e avisa", async () => {
    vi.useFakeTimers()
    const exhaust = async () => { for (const delay of RETRY_DELAYS_MS) await act(async () => { await vi.advanceTimersByTimeAsync(delay) }) }
    await renderAt("/produto/yara", async () => failure)
    await exhaust()
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeTruthy()
    expect(screen.queryByText("Este produto não está mais na loja")).toBeNull()
    cleanup()

    cache(CATALOG)
    await renderAt("/produto/yara", async () => failure)
    await exhaust()
    expect(title()).toBe("Yara")
    expect(screen.getByText(/Exibindo a última versão salva/)).toBeTruthy()
  })
})

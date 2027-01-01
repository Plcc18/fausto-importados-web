// @vitest-environment jsdom
/** Páginas de produtos: o que cada uma mostra, filtros e ordenação no endereço, busca e links antigos. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter, Routes, useLocation, useNavigate } from "react-router-dom"

vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => ({ status: "ready", campaign: null }),
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const { storeRoutes } = await import("./storeRoutes")
const { ScrollToTop } = await import("./ScrollToTop")

const product = (name: string, price: number, category: string, extra: object = {}) => ({
  id: name, name, brand: "Marca", description: "d", price, image: "/x.png", category, size: "100", inStock: true,
  olfactiveFamily: "FLORAL", ...extra,
})
const CATALOG = [
  product("Aventus", 90, "MASCULINO"),
  product("Baccarat", 300, "FEMININO", { originalPrice: 330 }),
  product("Brisa", 50, "FEMININO", { bodySplash: true, originalPrice: 100 }),
  product("Citrus", 60, "MASCULINO", { bodySplash: true }),
]
const many = Array.from({ length: 30 }, (_, i) => product(`P${String(i + 1).padStart(2, "0")}`, 100, "MASCULINO"))

function Probe() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output data-testid="endereco">{decodeURIComponent(pathname + search)}</output>
      <button onClick={() => navigate(-1)}>voltar do navegador</button>
    </>
  )
}

/** `ranges` ausente: a API ainda não tem a rota. */
async function renderAt(path: string, content: unknown[] = CATALOG, ranges?: unknown) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/product")) return { ok: true, status: 200, json: async () => ({ content }) } as Response
    if (url.endsWith("/api/price-ranges") && ranges) return { ok: true, status: 200, json: async () => ranges } as Response
    return { ok: false, status: 404, json: async () => ({}) } as Response
  }))
  render(
    <MemoryRouter initialEntries={[path]}>
      <ScrollToTop />
      <Routes>{storeRoutes}</Routes>
      <Probe />
    </MemoryRouter>,
  )
  await act(async () => {})
}
const address = () => screen.getByTestId("endereco").textContent
const names = () => within(screen.queryByTestId("catalogo") ?? document.createElement("div")).queryAllByRole("heading", { level: 3 }).map((h) => h.textContent)
const title = () => screen.getByRole("heading", { level: 1 }).textContent
const menu = (name: string) => within(within(screen.getByRole("banner")).getByRole("navigation")).getByRole("link", { name })
const searchField = () => screen.getByRole("textbox", { name: "Buscar produtos" }) as HTMLInputElement
const back = () => act(async () => { fireEvent.click(screen.getByText("voltar do navegador")) })
const pick = (button: string, option: string) => {
  fireEvent.click(screen.getByRole("button", { name: button }))
  fireEvent.click(within(screen.getByRole("dialog")).getByText(option))
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("scrollTo", vi.fn())
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("cada página", () => {
  it.each([
    ["/perfumes", "Perfumes", ["Aventus", "Baccarat"]],
    ["/perfumes?genero=feminino", "Perfumes femininos", ["Baccarat"]],
    ["/body-splash", "Body Splash", ["Brisa", "Citrus"]],
    ["/body-splash?genero=masculino", "Body Splash masculino", ["Citrus"]],
    ["/promocoes", "Promoções", ["Brisa", "Baccarat"]], // 50% antes de 9%
    ["/promocoes?ordem=relevancia", "Promoções", ["Baccarat", "Brisa"]],
    ["/busca", "Todos os produtos", ["Aventus", "Baccarat", "Brisa", "Citrus"]],
    ["/busca?q=body+splash", "Resultados para “body splash”", ["Brisa", "Citrus"]],
    ["/busca?tipo=body-splash&genero=feminino", "Todos os produtos", ["Brisa"]],
    ["/perfumes?familia=floral&max=100", "Perfumes", ["Aventus"]],
    ["/perfumes?genero=xyz&min=abc&ordem=zzz&pagina=-3", "Perfumes", ["Aventus", "Baccarat"]],
  ])("%s abre por link direto, com título próprio", async (path, heading, products) => {
    await renderAt(path)
    expect([title(), names()]).toEqual([heading, products])
    expect(document.title).toBe(`${heading} · Fausto Importados`)
  })

  it("sem nenhum produto, explica e oferece uma saída", async () => {
    await renderAt("/promocoes", [CATALOG[0]])
    expect(screen.getByRole("heading", { name: "Nenhuma promoção no momento" })).toBeTruthy()
    fireEvent.click(screen.getByRole("link", { name: "Ver todos os perfumes" }))
    expect(title()).toBe("Perfumes")
  })

  it("o filtro de tipo só existe onde há os dois", async () => {
    await renderAt("/perfumes")
    expect(screen.queryByRole("button", { name: "Body Splash" })).toBeNull()
    cleanup()
    await renderAt("/promocoes")
    fireEvent.click(screen.getByRole("button", { name: "Body Splash" }))
    expect([address(), names()]).toEqual(["/promocoes?tipo=body-splash", ["Brisa"]])
  })
})

describe("filtros no endereço", () => {
  it("menu, filtros e ordenação mudam o endereço, e o voltar desfaz um de cada vez", async () => {
    await renderAt("/")
    fireEvent.click(menu("Feminino"))
    expect([address(), names()]).toEqual(["/perfumes?genero=feminino", ["Baccarat"]])
    pick("Feminino", "Todos")
    pick("Relevância", "Maior preço")
    expect([address(), names()]).toEqual(["/perfumes?ordem=maior-preco", ["Baccarat", "Aventus"]])

    await back()
    expect([address(), names()]).toEqual(["/perfumes", ["Aventus", "Baccarat"]])
    await back()
    expect(names()).toEqual(["Baccarat"])
    await back()
    expect(address()).toBe("/")
  })

  it("remover filtros mantém a busca, a ordenação e os parâmetros de quem trouxe a visita", async () => {
    await renderAt("/busca?q=marca&genero=unissex&min=5&ordem=nome&utm_source=instagram")
    expect(screen.getByRole("heading", { name: "Nenhuma fragrância encontrada" })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Remover filtros" }))
    expect(address()).toBe("/busca?q=marca&ordem=nome&utm_source=instagram")
    expect(names()).toHaveLength(4)
  })

  it("o preço digitado vai para o endereço depois da pausa, sem criar uma volta por tecla", async () => {
    await renderAt("/")
    fireEvent.click(screen.getByRole("link", { name: "Ver todos os perfumes" }))
    fireEvent.click(screen.getByRole("button", { name: "Preço" }))
    for (const value of ["1", "10", "100"]) fireEvent.change(screen.getByLabelText("Máximo"), { target: { value } })
    await vi.waitFor(() => expect(address()).toBe("/perfumes?max=100"))
    expect(names()).toEqual(["Aventus"])
    await back()
    expect(address()).toBe("/")
  })

  it("a página da lista fica no endereço e volta para a primeira quando o filtro muda", async () => {
    await renderAt("/perfumes", many)
    fireEvent.click(screen.getByRole("button", { name: "3" }))
    expect([address(), names()]).toEqual(["/perfumes?pagina=3", many.slice(24).map((p) => p.name)])
    pick("Relevância", "Novidades")
    expect(address()).toBe("/perfumes?ordem=novidades")
    cleanup()
    await renderAt("/perfumes?pagina=99", many) // além da última: a última
    expect(names()).toHaveLength(6)
  })

  it("página nova, troca de gênero no menu e página da lista abrem no topo; filtro e voltar não rolam", async () => {
    await renderAt("/", many)
    const scrolls = () => vi.mocked(window.scrollTo).mock.calls.length
    fireEvent.click(menu("Masculino"))
    expect(scrolls()).toBe(1)
    fireEvent.click(menu("Unissex"))
    expect(scrolls()).toBe(2)
    fireEvent.click(menu("Masculino"))
    fireEvent.click(screen.getByRole("button", { name: "2" }))
    expect(scrolls()).toBe(4)
    pick("Relevância", "Menor preço")
    await back()
    expect(scrolls()).toBe(4)
  })
})

describe("busca", () => {
  it("o campo filtra depois da pausa, e o Enter na hora; limpar mostra tudo", async () => {
    await renderAt("/busca")
    fireEvent.change(searchField(), { target: { value: "aven" } })
    expect(names()).toHaveLength(4)
    await vi.waitFor(() => expect(names()).toEqual(["Aventus"]))

    fireEvent.change(searchField(), { target: { value: "citrus" } })
    fireEvent.submit(screen.getByRole("search"))
    expect([address(), names()]).toEqual(["/busca?q=citrus", ["Citrus"]])
    fireEvent.click(screen.getByRole("button", { name: "Limpar a busca" }))
    expect([address(), searchField().value]).toEqual(["/busca", ""])
  })

  it("o que foi digitado durante a pausa não se perde, e o campo acompanha o voltar", async () => {
    await renderAt("/")
    fireEvent.change(searchField(), { target: { value: "brisa" } })
    fireEvent.submit(screen.getByRole("search"))
    expect([address(), searchField().value]).toEqual(["/busca?q=brisa", "brisa"])
    fireEvent.change(searchField(), { target: { value: "bacc" } })
    await vi.waitFor(() => expect(address()).toBe("/busca?q=bacc"))
    fireEvent.change(searchField(), { target: { value: "baccarat" } })
    expect(searchField().value).toBe("baccarat")
    await back()
    expect(address()).toBe("/")
  })
})

describe("atalhos de preço da página inicial", () => {
  it("usam as faixas do painel, só com perfumes, e somem quando nenhum está nelas", async () => {
    await renderAt("/", CATALOG, { gift: { min: null, max: 95.5 }, luxury: { min: 1000, max: null } })
    expect(screen.queryByRole("link", { name: /Luxo/ })).toBeNull()
    fireEvent.click(screen.getByRole("link", { name: /Presente/ }))
    expect([address(), names()]).toEqual(["/perfumes?max=95.5", ["Aventus"]])
    expect(screen.getAllByText("R$ 0 — R$ 95,5").length).toBeGreaterThan(0)
  })

  it.each([["sem resposta", undefined], ["com resposta estranha", { gift: { min: "x" } }]])("%s, valem as faixas de sempre", async (_, ranges) => {
    await renderAt("/", CATALOG, ranges)
    expect(screen.getByRole("link", { name: /Presente/ }).getAttribute("href")).toBe("/perfumes?min=20&max=100")
    expect(screen.getByRole("link", { name: /Luxo/ }).getAttribute("href")).toBe("/perfumes?min=200")
  })
})

it("link compartilhado (/?produto=) abre os detalhes uma vez, mesmo de um produto do fim da lista", async () => {
  await renderAt("/?produto=P28&utm_source=whatsapp", many)
  expect(address()).toBe("/busca?produto=P28&utm_source=whatsapp")
  expect(within(await screen.findByRole("dialog")).getAllByText("P28").length).toBeGreaterThan(0)
  // ao fechar, os detalhes chamam `history.back()`: espera, para não devolver o endereço ao teste seguinte
  const wentBack = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
  await wentBack
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(names()[0]).toBe("P28")
})

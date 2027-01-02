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
const many = Array.from({ length: 60 }, (_, i) => product(`P${String(i + 1).padStart(2, "0")}`, 100, "MASCULINO"))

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
const pageSearch = () => within(screen.getByRole("main")).getByRole("search")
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
    ["/perfumes?genero=xyz&min=abc&ordem=zzz&mostrar=-3", "Perfumes", ["Aventus", "Baccarat"]],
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

  it("\"Mostrar mais\" traz mais 24 e fica no endereço: recarregar mantém, e o filtro recomeça", async () => {
    await renderAt("/", many)
    fireEvent.click(menu("Masculino"))
    expect([names().length, screen.getByText(/^Mostrando/).textContent]).toEqual([24, "Mostrando 24 de 60"])
    for (let i = 0; i < 2; i++) fireEvent.click(screen.getByRole("button", { name: "Mostrar mais" }))
    expect([address(), names()]).toEqual(["/perfumes?genero=masculino&mostrar=72", many.map((p) => p.name)])
    expect(screen.queryByRole("button", { name: "Mostrar mais" })).toBeNull()
    await back() // sai da lista, sem desfazer cada leva
    expect(address()).toBe("/")
    cleanup()

    await renderAt("/perfumes?mostrar=48", many)
    expect(names()).toHaveLength(48)
    pick("Relevância", "Novidades")
    expect([address(), names().length]).toEqual(["/perfumes?ordem=novidades", 24])
  })

  it("página nova e troca de gênero no menu abrem no topo; filtro, \"Mostrar mais\" e voltar não rolam", async () => {
    await renderAt("/", many)
    const scrolls = () => vi.mocked(window.scrollTo).mock.calls.length
    fireEvent.click(menu("Masculino"))
    expect(scrolls()).toBe(1)
    fireEvent.click(menu("Unissex"))
    expect(scrolls()).toBe(2)
    fireEvent.click(menu("Masculino"))
    expect(scrolls()).toBe(3)
    fireEvent.click(screen.getByRole("button", { name: "Mostrar mais" }))
    pick("Relevância", "Menor preço")
    await back()
    expect(scrolls()).toBe(3)
  })
})

describe("unissex que também combinam", () => {
  const unisex = Array.from({ length: 10 }, (_, i) => product(`U${i}`, i < 5 ? 80 : 200, "UNISSEX"))
  const catalog = [...CATALOG, ...unisex, product("Névoa", 50, "UNISSEX", { bodySplash: true })]
  const block = () => screen.queryByRole("region", { name: "Unissex que também combinam" })
  const suggested = () => within(block()!).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)

  it("aparece abaixo de Feminino e Masculino, só com perfumes e sem repetir a lista", async () => {
    await renderAt("/perfumes?genero=feminino", catalog)
    expect(names()).toEqual(["Baccarat"])
    expect(suggested()).toEqual(unisex.slice(0, 8).map((p) => p.name))
    fireEvent.click(within(block()!).getByRole("link", { name: "Ver todos os unissex (10)" }))
    expect([address(), names().length, block()]).toEqual(["/perfumes?genero=unissex", 10, null])
  })

  it("segue os outros filtros, e aparece mesmo se a lista ficar vazia", async () => {
    await renderAt("/perfumes?genero=feminino&max=100", catalog)
    expect(screen.getByRole("heading", { name: "Nenhuma fragrância encontrada" })).toBeTruthy()
    expect(suggested()).toEqual(["U0", "U1", "U2", "U3", "U4"])
    expect(within(block()!).queryByRole("link", { name: /Ver todos/ })).toBeNull()
  })

  it.each(["/perfumes", "/perfumes?genero=unissex", "/body-splash?genero=feminino", "/promocoes?genero=feminino"])("não aparece em %s", async (path) => {
    await renderAt(path, catalog)
    expect(block()).toBeNull()
  })
})

describe("busca", () => {
  it("o campo filtra depois da pausa, e o Enter na hora; limpar mostra tudo", async () => {
    await renderAt("/busca")
    fireEvent.change(searchField(), { target: { value: "aven" } })
    expect(names()).toHaveLength(4)
    await vi.waitFor(() => expect(names()).toEqual(["Aventus"]))

    fireEvent.change(searchField(), { target: { value: "citrus" } })
    fireEvent.submit(pageSearch())
    expect([address(), names()]).toEqual(["/busca?q=citrus", ["Citrus"]])
    fireEvent.click(screen.getByRole("button", { name: "Limpar a busca" }))
    expect([address(), searchField().value]).toEqual(["/busca", ""])
  })

  it("avisa quando corrige a digitação, e só nesse caso", async () => {
    await renderAt("/busca?q=avemtus")
    expect(names()).toEqual(["Aventus"])
    expect(screen.getByText(/Mostrando resultados para/).textContent).toBe("Mostrando resultados para Aventus")
    cleanup()
    await renderAt("/busca?q=aventus")
    expect(names()).toEqual(["Aventus"])
    expect(screen.queryByText(/Mostrando resultados para/)).toBeNull()
  })

  it("sem resultado: pergunta no WhatsApp com o termo e sugere outros produtos", async () => {
    await renderAt("/busca?q=malbec")
    const main = within(screen.getByRole("main"))
    expect(decodeURIComponent(main.getByRole("link", { name: "Perguntar no WhatsApp" }).getAttribute("href")!)).toContain('"malbec"')
    expect(within(main.getByRole("region", { name: "Conheça também" })).getAllByRole("heading", { level: 3 })).toHaveLength(4)
  })

  it("o que foi digitado durante a pausa não se perde, e o campo acompanha o voltar", async () => {
    await renderAt("/")
    const header = screen.getByRole("combobox", { name: "Buscar na loja" })
    fireEvent.change(header, { target: { value: "brisa" } })
    fireEvent.submit(header.closest("form")!)
    expect([address(), searchField().value]).toEqual(["/busca?q=brisa", "brisa"])
    fireEvent.change(searchField(), { target: { value: "bacc" } })
    await vi.waitFor(() => expect(address()).toBe("/busca?q=bacc"))
    fireEvent.change(searchField(), { target: { value: "baccarat" } })
    expect(searchField().value).toBe("baccarat")
    await back()
    expect(address()).toBe("/")
  })
})

it.each(["/perfumes", "/body-splash", "/promocoes", "/busca?q=brisa"])("%s tem \"Início\" no topo, para voltar sem depender do logo", async (path) => {
  await renderAt(path)
  fireEvent.click(within(screen.getByRole("main")).getByRole("link", { name: "Início" }))
  expect(address()).toBe("/")
})

describe("atalhos de preço", () => {
  const shortcut = (name: string) => screen.queryByRole("button", { name })

  it("usam as faixas do painel, só em Perfumes, e somem quando nenhum está nelas", async () => {
    const ranges = { gift: { min: null, max: 95.5 }, luxury: { min: 1000, max: null } }
    await renderAt("/perfumes", CATALOG, ranges)
    expect(shortcut("Luxo")).toBeNull()
    fireEvent.click(shortcut("Presente")!)
    expect([address(), names(), shortcut("Presente")!.getAttribute("aria-pressed")]).toEqual(["/perfumes?max=95.5", ["Aventus"], "true"])
    expect(screen.getAllByText("R$ 0 — R$ 95,5").length).toBeGreaterThan(0)
    fireEvent.click(shortcut("Presente")!)
    expect(address()).toBe("/perfumes")
    cleanup()
    await renderAt("/promocoes", CATALOG, ranges)
    expect(shortcut("Presente")).toBeNull()
  })

  it.each([["sem resposta", undefined], ["com resposta estranha", { gift: { min: "x" } }]])("%s, valem as faixas de sempre", async (_, ranges) => {
    await renderAt("/perfumes", CATALOG, ranges)
    fireEvent.click(shortcut("Presente")!)
    expect(address()).toBe("/perfumes?min=20&max=100")
    fireEvent.click(shortcut("Luxo")!)
    expect(address()).toBe("/perfumes?min=200")
  })
})

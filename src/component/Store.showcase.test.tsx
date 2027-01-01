// @vitest-environment jsdom
/** Página inicial: seções "Destaques", "Mais vendidos" e novidades, ordem padrão da vitrine e link compartilhado. */
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"

vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => ({ status: "ready", campaign: null }),
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const { Store } = await import("./Store")
const { ShopProvider } = await import("./ShopProvider")

// 15 produtos (2 páginas), do mais antigo (P01) ao mais novo (P15); P15 e P02 são destaque
const name = (n: number) => `P${String(n).padStart(2, "0")}`
const catalog = (featured: number[]) => Array.from({ length: 15 }, (_, i) => i + 1).map((n) => ({
  id: name(n), name: name(n), brand: "Marca", description: "d", price: 100, image: "/x.png", category: "MASCULINO",
  size: "100ml", inStock: true, olfactiveFamily: "floral", featured: featured.includes(n), createdAt: `2026-08-${String(n).padStart(2, "0")}T10:00:00`,
}))

/** `ranking` ausente: a API falha nos mais vendidos (ou ainda não tem a rota). */
async function renderStore(featured: number[], ranking?: number[], launches: Record<string, number[]> = {}) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/launches")) {
      const body = Object.entries(launches).map(([title, numbers]) => ({ id: title.toLowerCase().replaceAll(" ", "-"), title, productIds: numbers.map(name) }))
      return { ok: true, status: 200, json: async () => ({ launches: body }) } as Response
    }
    if (!url.endsWith("/best-sellers")) return { ok: true, status: 200, json: async () => ({ content: catalog(featured) }) } as Response
    return { ok: ranking !== undefined, status: ranking ? 200 : 500, json: async () => ({ productIds: ranking?.map(name) }) } as Response
  }))
  render(<MemoryRouter><ShopProvider><Store /></ShopProvider></MemoryRouter>)
  await act(async () => {})
}
const names = (root: HTMLElement) => within(root).queryAllByRole("heading", { level: 3 }).map((h) => h.textContent)
const grid = () => document.getElementById("colecao")!

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, "", "/")
})

const nextFrame = () => act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
const region = (name: string) => screen.getByRole("region", { name })
const titles = () => screen.getAllByRole("region").map((r) => within(r).getByRole("heading", { level: 2 }).textContent)

it("sem destaque marcado, não há seção e a vitrine vai de A a Z", async () => {
  await renderStore([])
  expect(screen.queryByRole("region", { name: "Destaques" })).toBeNull()
  expect(names(grid()).slice(0, 3)).toEqual(["P01", "P02", "P03"])
})

it("a vitrine abre pelos destaques e mais vendidos; o cliente pode trocar a ordem, e \"Mais vendidos\" só existe com vendas", async () => {
  await renderStore([7, 9], [12, 7])
  expect(names(grid()).slice(0, 5)).toEqual(["P07", "P09", "P12", "P01", "P02"])
  fireEvent.click(within(grid()).getByRole("button", { name: "Relevância" }))
  const options = () => within(screen.getByRole("dialog")).getAllByRole("button").map((b) => b.textContent)
  expect(options()).toEqual(["Relevância", "Mais vendidos", "Novidades", "Menor preço", "Maior preço", "Nome (A–Z)"])
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Novidades" }))
  expect(names(grid()).slice(0, 3)).toEqual(["P15", "P14", "P13"])
  cleanup()
  localStorage.clear()

  await renderStore([])
  fireEvent.click(within(grid()).getByRole("button", { name: "Relevância" }))
  expect(options()).not.toContain("Mais vendidos")
})

it("\"Ver todos\" abre a seção no lugar, sem mexer na vitrine", async () => {
  await renderStore([2, 4, 6, 8, 15])
  expect(names(region("Destaques"))).toEqual(["P15", "P08", "P06", "P04"])
  fireEvent.click(within(region("Destaques")).getByRole("button", { name: /Ver todos \(5\)/ }))
  expect(names(region("Destaques"))).toEqual(["P15", "P08", "P06", "P04", "P02"])
  expect(within(grid()).getByText(/15 fragrâncias/)).toBeTruthy()
})

it("\"Ver todos\" só aparece quando há o que abrir; com 4, some no computador, que já mostra todos", async () => {
  await renderStore([], undefined, { "Três": [1, 2, 3], "Quatro": [4, 5, 6, 7] })
  expect(within(region("Três")).queryByRole("button", { name: /Ver todos/ })).toBeNull()
  expect(within(region("Quatro")).getByRole("button", { name: /Ver todos \(4\)/ }).className).toContain("lg:hidden")
})

it("só a novidade de um produto usa o card largo, com a descrição, e ele também põe no carrinho", async () => {
  await renderStore([15], undefined, { "Body Splash": [3], "Verão": [4, 5] })
  const single = region("Body Splash")
  expect(within(single).getByText("d")).toBeTruthy() // descrição
  for (const other of ["Destaques", "Verão"]) expect(within(region(other)).queryByText("d")).toBeNull()
  fireEvent.click(within(single).getByRole("button", { name: /Adicionar/ }))
  expect(within(single).getByText("Adicionado")).toBeTruthy()
})

it("link compartilhado abre os detalhes, mesmo de um produto da página 2", async () => {
  window.history.replaceState(null, "", "/?produto=P14")
  await renderStore([2, 15])
  expect(within(await screen.findByRole("dialog")).getAllByText("P14").length).toBeGreaterThan(0)
  // ao sair, os detalhes chamam `history.back()`: espera, para não devolver o endereço ao teste seguinte
  const wentBack = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
  cleanup()
  await wentBack
})

it("sem resposta dos mais vendidos, a loja segue sem a seção; com a última guardada, usa ela", async () => {
  await renderStore([])
  expect(screen.queryByRole("region", { name: "Mais vendidos" })).toBeNull()
  expect(names(grid())).toHaveLength(12)
  cleanup()

  await renderStore([], [1, 2, 3, 4])
  cleanup()
  await renderStore([])
  expect(names(region("Mais vendidos"))).toEqual(["P01", "P02", "P03", "P04"])
})

it("a ordem é destaques, mais vendidos e novidades; cada uma mostra o que foi escolhido, mesmo repetindo", async () => {
  await renderStore([15], [15, 1, 2, 3], { "Coleção Verão": [8, 15], "Novidade Árabe": [6, 1] })
  expect(titles()).toEqual(["Destaques", "Mais vendidos", "Coleção Verão", "Novidade Árabe"])
  expect(names(region("Mais vendidos"))[0]).toBe("P15")
  expect(names(region("Coleção Verão"))).toEqual(["P08", "P15"])
  // a etiqueta não repete o que o nome já diz
  expect(within(region("Coleção Verão")).getByText("Novidade")).toBeTruthy()
  expect(within(region("Novidade Árabe")).queryByText("Novidade")).toBeNull()
})

it("os produtos das novidades levam o selo \"Novo\", também na vitrine; destaque não leva selo", async () => {
  await renderStore([3, 4], undefined, { "Body Splash": [3, 5] })
  expect(within(grid()).getAllByText("Novo")).toHaveLength(2)
  expect(within(grid()).queryByText("Destaque")).toBeNull()
})

it("o botão \"Novidades\" tira os filtros e leva até a primeira novidade, sem filtrar", async () => {
  await renderStore([], undefined, { "Coleção Verão": [8], "Body Splash": [6] })
  fireEvent.click(screen.getAllByRole("button", { name: "Promoções" })[0])
  await nextFrame()
  const scroll = vi.mocked(Element.prototype.scrollIntoView)
  scroll.mockClear()

  fireEvent.click(screen.getByRole("button", { name: /Novidades/ }))
  await nextFrame()

  expect((scroll.mock.contexts as Element[]).map((e) => e.id)).toEqual(["secao-novidade-coleção-verão"])
  expect(names(grid())).toHaveLength(12)
  expect(screen.getByRole("button", { name: /Novidades/ }).className).not.toContain("bg-primary ")
})

it("sem nenhuma novidade, não há o botão \"Novidades\"", async () => {
  await renderStore([15])
  expect(screen.getByRole("button", { name: /Presente/ })).toBeTruthy()
  expect(screen.queryByRole("button", { name: /Novidades/ })).toBeNull()
})

it("favoritos abrem numa lateral, do último ao primeiro, sem filtrar a vitrine; dá para comprar e tirar", async () => {
  await renderStore([])
  const cards = within(grid()).getAllByTitle("Salvar nos favoritos")
  fireEvent.click(cards[0])
  fireEvent.click(cards[1])
  fireEvent.click(screen.getByRole("button", { name: "Meus favoritos (2)" }))

  const panel = within(await screen.findByRole("dialog"))
  const items = () => panel.queryAllByRole("listitem").map((li) => li.querySelector(".font-medium")?.textContent)
  expect(items()).toEqual(["P02", "P01"])
  expect(grid().querySelectorAll("h3")).toHaveLength(12)

  fireEvent.click(panel.getAllByRole("button", { name: "Adicionar" })[0])
  expect(panel.getByRole("button", { name: /^Adicionado/ })).toBeTruthy()
  fireEvent.click(panel.getByRole("button", { name: "Tirar P02 dos favoritos" }))
  expect(items()).toEqual(["P01"])
  expect(JSON.parse(localStorage.getItem("fausto_favorites")!)).toEqual(["P01"])

  fireEvent.click(panel.getByRole("button", { name: /Ver carrinho \(1\)/ }))
  expect(within(await screen.findByRole("dialog")).getByText("Seu Carrinho")).toBeTruthy()
})

it("a fileira termina num card que também abre a seção; com até 4 produtos, ele não aparece", async () => {
  await renderStore([], undefined, { "Quatro": [1, 2, 3, 4], "Cinco": [5, 6, 7, 8, 9] })
  expect(within(region("Quatro")).queryByTestId("ver-todos-fim")).toBeNull()

  const end = within(region("Cinco")).getByTestId("ver-todos-fim")
  expect(end.textContent).toBe("Ver todos (5)")
  fireEvent.click(end)
  expect(names(region("Cinco"))).toHaveLength(5)
  expect(within(region("Cinco")).queryByTestId("ver-todos-fim")).toBeNull()

  fireEvent.click(within(region("Cinco")).getByRole("button", { name: "Mostrar menos" }))
  expect(names(region("Cinco"))).toHaveLength(4)
  expect(within(region("Cinco")).getByTestId("ver-todos-fim")).toBeTruthy()
})

it("os pontos contam as paradas da fileira e somem com a seção aberta ou quando tudo cabe na tela", async () => {
  await renderStore([], undefined, { "Dois": [1, 2], "Três": [3, 4, 5], "Cinco": [6, 7, 8, 9, 10] })
  const dots = (name: string) => within(region(name)).queryByTestId("pontos")?.children.length ?? 0
  expect(["Dois", "Três", "Cinco"].map(dots)).toEqual([0, 2, 4])
  fireEvent.click(within(region("Cinco")).getByRole("button", { name: /Ver todos/ }))
  expect(dots("Cinco")).toBe(0)
})

it("buscando ou filtrando, a vitrine vira \"Resultados\" e o botão traz a loja completa de volta", async () => {
  await renderStore([2, 15])
  const title = () => within(grid()).getByRole("heading", { level: 2 }).textContent
  const back = () => within(grid()).queryByRole("button", { name: /Voltar à loja completa/ })
  const search = screen.getByPlaceholderText(/^Buscar por marca/) as HTMLInputElement
  expect([title(), back()]).toEqual(["Nossa Coleção", null])

  fireEvent.change(search, { target: { value: "P03" } })
  await vi.waitFor(() => expect(title()).toBe("Resultados"))
  expect(within(grid()).getByText(/1 fragrância para “P03”/)).toBeTruthy()
  expect(screen.queryByRole("region", { name: "Destaques" })).toBeNull()

  const scroll = vi.mocked(Element.prototype.scrollIntoView)
  scroll.mockClear()
  fireEvent.click(back()!)
  // na hora, sem esperar a pausa da digitação: a página rola logo em seguida
  expect([title(), back(), search.value]).toEqual(["Nossa Coleção", null, ""])
  expect(names(grid())).toHaveLength(12)
  await nextFrame()
  expect((scroll.mock.contexts as Element[])[0].contains(region("Destaques"))).toBe(true)

  fireEvent.click(screen.getAllByRole("button", { name: "Promoções" })[0])
  expect(title()).toBe("Resultados")
  expect(back()).toBeTruthy()
})

it("com uma busca ligada, \"Novidades\" também leva até a novidade", async () => {
  await renderStore([], undefined, { "Body Splash": [6] })
  fireEvent.change(screen.getByPlaceholderText(/^Buscar por marca/), { target: { value: "P03" } })
  await vi.waitFor(() => expect(names(grid())).toEqual(["P03"]))
  fireEvent.click(screen.getByRole("button", { name: /Novidades/ }))
  expect(region("Body Splash")).toBeTruthy()
})

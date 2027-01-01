// @vitest-environment jsdom
/** Página inicial: seções "Destaques", "Mais vendidos" e novidades. E a ordem padrão de `/perfumes`. */
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter, Routes } from "react-router-dom"

vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => ({ status: "ready", campaign: null }),
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const { storeRoutes } = await import("./storeRoutes")

// 15 produtos, do mais antigo (P01) ao mais novo (P15); P15 e P02 são destaque
const name = (n: number) => `P${String(n).padStart(2, "0")}`
const catalog = (featured: number[]) => Array.from({ length: 15 }, (_, i) => i + 1).map((n) => ({
  id: name(n), name: name(n), brand: "Marca", description: "d", price: 100, image: "/x.png", category: "MASCULINO",
  size: "100ml", inStock: true, olfactiveFamily: "floral", featured: featured.includes(n), createdAt: `2026-08-${String(n).padStart(2, "0")}T10:00:00`,
}))

/** `ranking` ausente: a API falha nos mais vendidos (ou ainda não tem a rota). */
async function renderStore(featured: number[], ranking?: number[], launches: Record<string, number[]> = {}, path = "/", splashes: number[] = []) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/launches")) {
      const body = Object.entries(launches).map(([title, numbers]) => ({ id: title.toLowerCase().replaceAll(" ", "-"), title, productIds: numbers.map(name) }))
      return { ok: true, status: 200, json: async () => ({ launches: body }) } as Response
    }
    if (!url.endsWith("/best-sellers")) return { ok: true, status: 200, json: async () => ({ content: catalog(featured).map((p, i) => ({ ...p, bodySplash: splashes.includes(i + 1) })) }) } as Response
    return { ok: ranking !== undefined, status: ranking ? 200 : 500, json: async () => ({ productIds: ranking?.map(name) }) } as Response
  }))
  render(<MemoryRouter initialEntries={[path]}><Routes>{storeRoutes}</Routes></MemoryRouter>)
  await act(async () => {})
}
const names = (root: HTMLElement) => within(root).queryAllByRole("heading", { level: 3 }).map((h) => h.textContent)
const grid = () => screen.getByTestId("catalogo")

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

const region = (name: string) => screen.getByRole("region", { name })
const titles = () => screen.getAllByRole("region").map((r) => within(r).getByRole("heading", { level: 2 }).textContent)

it("sem destaque marcado, não há seção, e a lista completa vai de A a Z", async () => {
  await renderStore([])
  expect(screen.queryByRole("region", { name: "Destaques" })).toBeNull()
  expect(screen.getByRole("link", { name: "Ver todos os perfumes" }).getAttribute("href")).toBe("/perfumes")
  cleanup()
  await renderStore([], undefined, {}, "/perfumes")
  expect(names(grid()).slice(0, 3)).toEqual(["P01", "P02", "P03"])
})

it("a lista completa abre pelos destaques e mais vendidos; o cliente pode trocar a ordem, e \"Mais vendidos\" só existe com vendas", async () => {
  await renderStore([7, 9], [12, 7], {}, "/perfumes")
  expect(names(grid()).slice(0, 5)).toEqual(["P07", "P09", "P12", "P01", "P02"])
  fireEvent.click(screen.getByRole("button", { name: "Relevância" }))
  const options = () => within(screen.getByRole("dialog")).getAllByRole("button").map((b) => b.textContent)
  expect(options()).toEqual(["Relevância", "Mais vendidos", "Novidades", "Menor preço", "Maior preço", "Nome (A–Z)"])
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Novidades" }))
  expect(names(grid()).slice(0, 3)).toEqual(["P15", "P14", "P13"])
  cleanup()
  localStorage.clear()

  await renderStore([], undefined, {}, "/perfumes")
  fireEvent.click(screen.getByRole("button", { name: "Relevância" }))
  expect(options()).not.toContain("Mais vendidos")
})

it("\"Ver todos\" abre a seção no lugar", async () => {
  await renderStore([2, 4, 6, 8, 15])
  expect(names(region("Destaques"))).toEqual(["P15", "P08", "P06", "P04"])
  fireEvent.click(within(region("Destaques")).getByRole("button", { name: /Ver todos \(5\)/ }))
  expect(names(region("Destaques"))).toEqual(["P15", "P08", "P06", "P04", "P02"])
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

it("sem resposta dos mais vendidos, a loja segue sem a seção; com a última guardada, usa ela", async () => {
  await renderStore([])
  expect(screen.queryByRole("region", { name: "Mais vendidos" })).toBeNull()
  cleanup()

  await renderStore([], [1, 2, 3, 4])
  cleanup()
  await renderStore([])
  expect(names(region("Mais vendidos"))).toEqual(["P01", "P02", "P03", "P04"])
})

it("a ordem é destaques, novidades e mais vendidos; cada uma mostra o que foi escolhido, mesmo repetindo", async () => {
  await renderStore([15], [15, 1, 2, 3], { "Coleção Verão": [8, 15], "Novidade Árabe": [6, 1] })
  expect(titles()).toEqual(["Destaques", "Coleção Verão", "Novidade Árabe", "Mais vendidos", "Como comprar"])
  expect(names(region("Mais vendidos"))[0]).toBe("P15")
  expect(names(region("Coleção Verão"))).toEqual(["P08", "P15"])
  // a etiqueta não repete o que o nome já diz
  expect(within(region("Coleção Verão")).getByText("Novidade")).toBeTruthy()
  expect(within(region("Novidade Árabe")).queryByText("Novidade")).toBeNull()
})

it("os produtos das novidades levam o selo \"Novo\", também na lista completa; destaque não leva selo", async () => {
  await renderStore([3, 4], undefined, { "Body Splash": [3, 5] }, "/perfumes")
  expect(within(grid()).getAllByText("Novo")).toHaveLength(2)
  expect(within(grid()).queryByText("Destaque")).toBeNull()
})

it("body splash têm seção própria, e \"Ver todos\" abre a página deles", async () => {
  await renderStore([1], [1, 2, 3, 4], { "Verão": [5, 6] }, "/", [7, 8, 9, 10, 11])
  expect(titles()).toEqual(["Destaques", "Verão", "Body Splash", "Mais vendidos", "Como comprar"])
  const splash = within(region("Body Splash"))
  expect(names(region("Body Splash"))).toEqual(["P07", "P08", "P09", "P10"])
  expect(splash.getByTestId("ver-todos-fim").getAttribute("href")).toBe("/body-splash")
  fireEvent.click(splash.getByRole("link", { name: "Ver todos: Body Splash" }))
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Body Splash")
})

it("as categorias usam a foto de um produto disponível; sem body splash, a dele não aparece", async () => {
  const categories = () => within(screen.getByRole("navigation", { name: "Categorias" })).getAllByRole("link")
  await renderStore([])
  expect(categories().map((a) => [a.textContent, a.getAttribute("href"), a.querySelector("img") !== null])).toEqual([
    ["Feminino", "/perfumes?genero=feminino", false], ["Masculino", "/perfumes?genero=masculino", true], ["Unissex", "/perfumes?genero=unissex", false],
  ])
  cleanup()
  localStorage.clear()
  await renderStore([], undefined, {}, "/", [7])
  expect(categories().at(-1)!.getAttribute("href")).toBe("/body-splash")
})

it("favoritos abrem numa lateral, do último ao primeiro; dá para comprar e tirar", async () => {
  await renderStore([], undefined, {}, "/perfumes")
  const cards = within(grid()).getAllByTitle("Salvar nos favoritos")
  fireEvent.click(cards[0])
  fireEvent.click(cards[1])
  fireEvent.click(screen.getByRole("button", { name: "Meus favoritos (2)" }))

  const panel = within(await screen.findByRole("dialog"))
  const items = () => panel.queryAllByRole("listitem").map((li) => li.querySelector(".font-medium")?.textContent)
  expect(items()).toEqual(["P02", "P01"])
  expect(grid().querySelectorAll("h3")).toHaveLength(15)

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


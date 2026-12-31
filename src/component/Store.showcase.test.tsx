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
  render(<MemoryRouter><Store /></MemoryRouter>)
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

it("sem destaque marcado, não há seção e a vitrine começa pelos mais novos", async () => {
  await renderStore([])
  expect(screen.queryByRole("region", { name: "Destaques" })).toBeNull()
  expect(names(grid()).slice(0, 3)).toEqual(["P15", "P14", "P13"])
})

it("destaques aparecem na seção e vão para o fim da vitrine", async () => {
  await renderStore([2, 15])
  expect(names(screen.getByRole("region", { name: "Destaques" }))).toEqual(["P15", "P02"])
  expect(names(grid())[0]).toBe("P14")
  expect(names(grid())).not.toContain("P15") // ficou na página 2
  expect(within(grid()).getByText(/15 fragrâncias/)).toBeTruthy()
})

it("\"Ver todos\" filtra a vitrine pelos destaques", async () => {
  await renderStore([2, 4, 6, 8, 15])
  fireEvent.click(screen.getByRole("button", { name: /Ver todos \(5\)/ }))
  expect(names(grid())).toEqual(["P15", "P08", "P06", "P04", "P02"])
})

it("\"Ver todos\" só aparece quando a seção não mostra tudo; com 4 aparece, porque o tablet esconde o último", async () => {
  await renderStore([], undefined, { "Três": [1, 2, 3], "Quatro": [4, 5, 6, 7] })
  expect(within(screen.getByRole("region", { name: "Três" })).queryByRole("button", { name: /Ver todos/ })).toBeNull()
  expect(within(screen.getByRole("region", { name: "Quatro" })).getByRole("button", { name: /Ver todos \(4\)/ })).toBeTruthy()
})

it("novidade de um produto só aparece mesmo se ele já é destaque", async () => {
  await renderStore([2, 15], undefined, { "Body Splash": [15] })
  expect(names(screen.getByRole("region", { name: "Destaques" }))).toEqual(["P15", "P02"])
  expect(names(screen.getByRole("region", { name: "Body Splash" }))).toEqual(["P15"])
})

it("só a novidade de um produto usa o card largo, com a descrição, e ele também põe no carrinho", async () => {
  await renderStore([15], undefined, { "Body Splash": [3], "Verão": [4, 5] })
  const single = screen.getByRole("region", { name: "Body Splash" })
  expect(within(single).getByText("d")).toBeTruthy() // descrição
  for (const other of ["Destaques", "Verão"]) expect(within(screen.getByRole("region", { name: other })).queryByText("d")).toBeNull()
  fireEvent.click(within(single).getByRole("button", { name: /Adicionar/ }))
  expect(within(single).getByText("Adicionado")).toBeTruthy()
})

it("link compartilhado de um destaque abre os detalhes", async () => {
  window.history.replaceState(null, "", "/?produto=P02")
  await renderStore([2, 15])
  expect(within(await screen.findByRole("dialog")).getAllByText("P02").length).toBeGreaterThan(0)
})

it("mais vendidos vêm depois dos destaques, sem repetir produto", async () => {
  await renderStore([2, 15], [2, 7, 5, 9, 1])
  expect(screen.getAllByRole("region").map((r) => within(r).getByRole("heading", { level: 2 }).textContent)).toEqual(["Destaques", "Mais vendidos"])
  expect(names(screen.getByRole("region", { name: "Mais vendidos" }))).toEqual(["P07", "P05", "P09", "P01"])
  expect(names(grid()).slice(0, 9)).not.toContain("P07") // os 9 ainda não mostrados vêm antes
})

it("sem resposta dos mais vendidos, a loja segue sem a seção; com a última guardada, usa ela", async () => {
  await renderStore([])
  expect(screen.queryByRole("region", { name: "Mais vendidos" })).toBeNull()
  expect(names(grid())).toHaveLength(12)
  cleanup()

  await renderStore([], [1, 2, 3, 4])
  cleanup()
  await renderStore([])
  expect(names(screen.getByRole("region", { name: "Mais vendidos" }))).toEqual(["P01", "P02", "P03", "P04"])
})

it("cada novidade vira uma seção com o nome dela, depois dos mais vendidos, e abre pelo \"Ver todos\"", async () => {
  await renderStore([15], [1, 2, 3, 4], { "Coleção Verão": [8, 15], "Body Splash": [6] })
  const titles = screen.getAllByRole("region").map((r) => within(r).getByRole("heading", { level: 2 }).textContent)
  expect(titles).toEqual(["Destaques", "Mais vendidos", "Coleção Verão", "Body Splash"])
  const verao = screen.getByRole("region", { name: "Coleção Verão" })
  expect(names(verao)).toEqual(["P08"]) // P15 já está nos destaques
  fireEvent.click(within(verao).getByRole("button", { name: /Ver todos \(2\)/ }))
  expect(names(grid())).toEqual(["P08", "P15"])
})

it("o filtro rápido \"Novidades\" abre todas as novidades; clicar de novo desfaz", async () => {
  await renderStore([], undefined, { "Coleção Verão": [8], "Body Splash": [6] })
  const button = screen.getByRole("button", { name: /Novidades/ })
  fireEvent.click(button)
  expect(names(grid())).toEqual(["P08", "P06"])
  fireEvent.click(button)
  expect(names(grid())).toHaveLength(12)
})

it("sem nenhuma novidade, o filtro rápido mostra os últimos cadastrados", async () => {
  await renderStore([15])
  expect(names(grid())[0]).toBe("P14")
  fireEvent.click(screen.getByRole("button", { name: /Novidades/ }))
  expect(names(grid())[0]).toBe("P15")
})

// @vitest-environment jsdom
/** Loja: "Body Splash" no menu, na vitrine e na busca; botões "Presente" e "Luxo" com as faixas do painel. */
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

const product = (name: string, price: number, category: string, bodySplash?: boolean) => ({
  id: name, name, brand: "Marca", description: "d", price, image: "/x.png", category, size: "100", inStock: true,
  olfactiveFamily: "floral", bodySplash,
})
const perfumes = [product("Aventus", 90, "MASCULINO"), product("Baccarat", 300, "FEMININO")]
const splashes = [product("Brisa", 50, "FEMININO", true), product("Citrus", 60, "MASCULINO", true)]

/** `ranges` ausente: a API ainda não tem a rota. */
async function renderStore(content: unknown[], ranges?: unknown) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/product")) return { ok: true, status: 200, json: async () => ({ content }) } as Response
    if (url.endsWith("/api/price-ranges") && ranges) return { ok: true, status: 200, json: async () => ranges } as Response
    return { ok: false, status: 404, json: async () => ({}) } as Response
  }))
  render(<MemoryRouter><ShopProvider><Store /></ShopProvider></MemoryRouter>)
  await act(async () => {})
}
const grid = () => document.getElementById("colecao")!
const names = () => within(grid()).queryAllByRole("heading", { level: 3 }).map((h) => h.textContent)
const pill = () => within(grid()).getByRole("button", { name: "Body Splash" })

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal("scrollBy", vi.fn())
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("sem body splash no catálogo, não há item no menu nem filtro na vitrine", async () => {
  await renderStore(perfumes)
  expect(names()).toEqual(["Aventus", "Baccarat"])
  expect(screen.queryByRole("button", { name: "Body Splash" })).toBeNull()
})

it("o menu e o filtro da vitrine mostram só os body splash, e somam com o gênero", async () => {
  await renderStore([...perfumes, ...splashes])
  fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Body Splash" }))
  expect(names()).toEqual(["Brisa", "Citrus"])
  expect(pill().getAttribute("aria-pressed")).toBe("true")

  fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "feminino" }))
  expect(names()).toEqual(["Brisa"])

  fireEvent.click(within(grid()).getByRole("button", { name: "Tirar o filtro Body Splash" }))
  expect(names()).toEqual(["Baccarat", "Brisa"])
  fireEvent.click(pill())
  fireEvent.click(within(grid()).getByRole("button", { name: /Voltar à loja completa/ }))
  expect(names()).toHaveLength(4)
})

it("o card e os detalhes dizem que é body splash, e a busca encontra por isso", async () => {
  await renderStore([...perfumes, ...splashes])
  expect(within(grid()).getAllByText(/^Body Splash · 100ml/)).toHaveLength(2)
  fireEvent.change(screen.getByPlaceholderText(/^Buscar por marca/), { target: { value: "body splash" } })
  await vi.waitFor(() => expect(names()).toEqual(["Brisa", "Citrus"]))
})

it("os botões usam as faixas do painel e somem quando nenhum produto está nelas", async () => {
  await renderStore(perfumes, { gift: { min: null, max: 95.5 }, luxury: { min: 1000, max: null } })
  expect(screen.queryByRole("button", { name: /Luxo/ })).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: /Presente/ }))
  expect(names()).toEqual(["Aventus"])
  expect(within(grid()).getAllByText("R$ 0 — R$ 95,5").length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole("button", { name: /Presente/ }))
  expect(names()).toHaveLength(2)
})

it.each([["sem resposta", undefined], ["com resposta estranha", { gift: { min: "x" } }]])("%s, valem as faixas de sempre", async (_, ranges) => {
  await renderStore(perfumes, ranges)
  fireEvent.click(screen.getByRole("button", { name: /Luxo/ }))
  expect(names()).toEqual(["Baccarat"])
  fireEvent.click(screen.getByRole("button", { name: /Presente/ }))
  expect(names()).toEqual(["Aventus"])
})

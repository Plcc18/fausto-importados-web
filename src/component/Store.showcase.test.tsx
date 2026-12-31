// @vitest-environment jsdom
/** Página inicial: seção "Destaques", ordem padrão da vitrine e link compartilhado. */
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

async function renderStore(featured: number[]) {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ content: catalog(featured) }) }) as Response))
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
  await renderStore([2, 15])
  fireEvent.click(screen.getByRole("button", { name: /Ver todos \(2\)/ }))
  expect(names(grid())).toEqual(["P15", "P02"])
})

it("link compartilhado de um destaque abre os detalhes", async () => {
  window.history.replaceState(null, "", "/?produto=P02")
  await renderStore([2, 15])
  expect(within(await screen.findByRole("dialog")).getAllByText("P02").length).toBeGreaterThan(0)
})

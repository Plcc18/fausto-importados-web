// @vitest-environment jsdom
/** Seção com visual próprio (coleção Ferrari): muda a aparência, e não o que a seção faz. */
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter, Routes } from "react-router-dom"

vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => ({ status: "ready", campaign: null }),
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const { storeRoutes } = await import("./storeRoutes")

const product = (i: number, extra: object = {}) => ({
  id: `f${i}`, name: `Scuderia ${i}`, brand: "Ferrari", description: "d", price: 279.9, image: "/x.png", category: "MASCULINO",
  size: "125", inStock: true, olfactiveFamily: "FLORAL", ...extra,
})
const CATALOG = [...Array.from({ length: 10 }, (_, i) => i + 1).map((i) => product(i)), product(99, { name: "Splash", bodySplash: true })]

async function renderHome(title: string, count: number) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const body = url.endsWith("/api/product") ? { content: CATALOG }
      : url.endsWith("/api/launches") ? { launches: [{ id: "n1", title, productIds: CATALOG.slice(0, count).map((p) => p.id) }] } : {}
    return { ok: true, status: 200, json: async () => body } as Response
  }))
  render(<MemoryRouter><Routes>{storeRoutes}</Routes></MemoryRouter>)
  await act(async () => {})
}
const special = () => within(screen.getByTestId("secao-especial"))
const names = () => special().getAllByRole("heading", { level: 3 }).map((h) => h.textContent)

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("a arte fica só na coleção Ferrari, com título e cards de verdade", async () => {
  await renderHome("Coleção Ferrari", 2)
  expect(special().getByRole("heading", { level: 2, name: "Coleção Ferrari" })).toBeTruthy()
  expect(screen.getByTestId("arte-da-secao").style.backgroundImage).toContain("colecao-ferrari")
  expect(special().queryByText("Splash")).toBeNull()
  expect(screen.getByRole("heading", { level: 2, name: "Body Splash" })).toBeTruthy()

  fireEvent.click(special().getAllByRole("button", { name: /^Adicionar/ })[0])
  fireEvent.click(special().getAllByTitle("Salvar nos favoritos")[0])
  expect(JSON.parse(localStorage.getItem("perfumaria_cart")!)[0].product.id).toBe("f1")
  expect(screen.getByRole("button", { name: "Meus favoritos (1)" })).toBeTruthy()
  expect(special().getByRole("link", { name: "Explorar coleção" }).getAttribute("href")).toBe("/busca?q=Ferrari")
})

it("com mais de 8, \"Explorar coleção\" abre todos no lugar e fecha", async () => {
  await renderHome("Coleção Ferrari", 10)
  expect(names()).toHaveLength(8)
  fireEvent.click(special().getByRole("button", { name: "Explorar coleção" }))
  expect(names()).toHaveLength(10)
  fireEvent.click(special().getByRole("button", { name: "Mostrar menos" }))
  expect(names()).toHaveLength(8)
})

it("outra novidade continua com o visual de sempre", async () => {
  await renderHome("Coleção Árabe", 2)
  expect(screen.getByRole("heading", { level: 2, name: "Coleção Árabe" })).toBeTruthy()
  expect(screen.queryByTestId("secao-especial")).toBeNull()
})

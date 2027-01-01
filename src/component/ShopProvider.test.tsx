// @vitest-environment jsdom
/** Estado comum das páginas da loja: trocar de página não perde o carrinho nem busca o catálogo de novo. */
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { Link, MemoryRouter, Route, Routes } from "react-router-dom"

vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => ({ status: "ready", campaign: null }),
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const { ShopLayout } = await import("./ShopProvider")
const { ShopProductCard } = await import("./ShopProductCard")
const { useShop } = await import("./useShop")

const product = {
  id: "p1", name: "Yara", brand: "Lattafa", description: "d", price: 100, image: "/x.png", category: "FEMININO",
  size: "100", inStock: true, olfactiveFamily: "floral",
}

function Page({ title, to }: { title: string; to: string }) {
  const shop = useShop()
  return (
    <>
      <h1>{title}</h1>
      <p>carrinho: {shop.cartCount}, favoritos: {shop.favoriteProducts.length}</p>
      {shop.products.map((p) => <ShopProductCard key={p.id} product={p} />)}
      <button onClick={() => shop.setIsCartOpen(true)}>Abrir carrinho</button>
      <Link to={to}>Outra página</Link>
    </>
  )
}

const fetchMock = vi.fn(async (url: string) =>
  ({ ok: true, status: 200, json: async () => (url.endsWith("/api/product") ? { content: [product] } : {}) }) as Response)
const catalogRequests = () => fetchMock.mock.calls.filter(([url]) => url.endsWith("/api/product")).length

beforeEach(async () => {
  localStorage.clear()
  fetchMock.mockClear()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
  render(
    <MemoryRouter initialEntries={["/a"]}>
      <Routes>
        <Route element={<ShopLayout />}>
          <Route path="/a" element={<Page title="Página A" to="/b" />} />
          <Route path="/b" element={<Page title="Página B" to="/a" />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  await act(async () => {})
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("trocar de página mantém carrinho, favoritos e catálogo, sem nova busca", async () => {
  fireEvent.click(screen.getByRole("button", { name: /^Adicionar/ }))
  fireEvent.click(screen.getByTitle("Salvar nos favoritos"))
  const before = catalogRequests()
  expect(before).toBeGreaterThan(0)

  fireEvent.click(screen.getByRole("link", { name: "Outra página" }))
  await act(async () => {})
  expect(screen.getByRole("heading", { name: "Página B" })).toBeTruthy()
  expect(screen.getByText("carrinho: 1, favoritos: 1")).toBeTruthy()
  expect(screen.getByText("Yara")).toBeTruthy()
  expect(catalogRequests()).toBe(before)
})

it("os botões do carrinho só com ícone dizem o que fazem", async () => {
  fireEvent.click(screen.getByRole("button", { name: /^Adicionar/ }))
  fireEvent.click(screen.getByRole("button", { name: "Abrir carrinho" }))
  await act(async () => {})
  const cart = within(screen.getByRole("dialog"))
  fireEvent.click(cart.getByRole("button", { name: "Aumentar a quantidade de Yara" }))
  expect(cart.getByText("2", { selector: "span.w-8" })).toBeTruthy()
  fireEvent.click(cart.getByRole("button", { name: "Diminuir a quantidade de Yara" }))
  fireEvent.click(cart.getByRole("button", { name: "Tirar Yara do carrinho" }))
  expect(cart.getByText("Carrinho vazio")).toBeTruthy()
  fireEvent.click(cart.getByRole("button", { name: "Fechar carrinho" }))
  expect(screen.queryByRole("dialog")).toBeNull()
})

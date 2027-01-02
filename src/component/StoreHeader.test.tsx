// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { StoreHeader } from "./StoreHeader"

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false, onchange: null,
  }))
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})))
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

function renderHeader(overrides: Partial<Parameters<typeof StoreHeader>[0]> = {}, path = "/") {
  const props = { hasBodySplash: true, favoritesCount: 0, cartCount: 0, onOpenSearch: vi.fn(), onOpenFavorites: vi.fn(), onOpenCart: vi.fn(), ...overrides }
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreHeader {...props} />
    </MemoryRouter>,
  )
  return props
}
const MENU = [
  ["Início", "/"],
  ["Feminino", "/perfumes?genero=feminino"],
  ["Masculino", "/perfumes?genero=masculino"],
  ["Unissex", "/perfumes?genero=unissex"],
  ["Body Splash", "/body-splash"],
  ["Promoções", "/promocoes"],
]
const links = (root: HTMLElement) => within(root).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])

describe("StoreHeader", () => {
  it("busca, favoritos e carrinho avisam a loja", () => {
    const props = renderHeader()
    fireEvent.click(screen.getByRole("button", { name: "Buscar produtos" }))
    expect(props.onOpenSearch).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByTitle("Meus favoritos"))
    fireEvent.click(screen.getByRole("button", { name: "Sacola" }))
    expect(props.onOpenFavorites).toHaveBeenCalledOnce()
    expect(props.onOpenCart).toHaveBeenCalledOnce()
  })

  it.each([
    ["/perfumes?genero=feminino&ordem=nome", "Feminino"],
    ["/body-splash", "Body Splash"],
    ["/promocoes?genero=masculino", "Promoções"],
    ["/perfumes", undefined],
    ["/", "Início"],
  ])("em %s, o item marcado é %s", (path, current) => {
    renderHeader({}, path)
    const marked = within(screen.getByRole("navigation")).queryAllByRole("link", { current: "page" })
    expect(marked.map((link) => link.textContent)).toEqual(current ? [current] : [])
  })

  it("mostra a quantidade de favoritos e de itens no carrinho", () => {
    renderHeader({ favoritesCount: 3, cartCount: 2 })

    expect(screen.getByTitle("Meus favoritos").textContent).toBe("3")
    expect(screen.getByRole("button", { name: "Sacola, 2 itens" })).toBeTruthy()
  })

  it("o menu é o mesmo no computador e no celular, e Body Splash só aparece quando há algum", () => {
    renderHeader({ hasBodySplash: false })
    expect(links(screen.getByRole("navigation"))).toEqual(MENU.filter(([label]) => label !== "Body Splash"))
    cleanup()

    renderHeader()
    expect(links(screen.getByRole("navigation"))).toEqual(MENU)
    fireEvent.click(screen.getByRole("button", { name: "Menu" }))
    expect(links(within(screen.getByRole("dialog")).getByRole("navigation"))).toEqual(MENU)
  })

  it("no celular, o menu fecha depois de uma escolha; favoritos ficam só no coração do topo", () => {
    renderHeader({ favoritesCount: 2 })
    fireEvent.click(screen.getByRole("button", { name: "Menu" }))
    const menu = within(screen.getByRole("dialog"))
    expect(menu.queryByRole("button", { name: /Favoritos/i })).toBeNull()
    fireEvent.click(menu.getByRole("link", { name: "Unissex" }))
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("o tema também fica no menu do celular, e os dois botões andam juntos", () => {
    renderHeader()
    fireEvent.click(screen.getByRole("button", { name: "Menu" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Tema escuro" }))
    expect(screen.getAllByTitle("Mudar para tema claro")).toHaveLength(2)
    expect(document.documentElement.classList.contains("dark")).toBe(true)
  })

  it("o coração diz o nome e quantos há", () => {
    renderHeader({ favoritesCount: 3 })
    expect(screen.getByRole("button", { name: "Meus favoritos (3)" })).toBeTruthy()
    cleanup()
    renderHeader()
    expect(screen.getByRole("button", { name: "Meus favoritos" })).toBeTruthy()
  })

  it("o coração reage quando um favorito entra, e não ao abrir a loja nem ao tirar", () => {
    const props = { hasBodySplash: false, cartCount: 0, onOpenSearch: vi.fn(), onOpenFavorites: vi.fn(), onOpenCart: vi.fn() }
    const tree = (favoritesCount: number) => <MemoryRouter><StoreHeader {...props} favoritesCount={favoritesCount} /></MemoryRouter>
    const view = render(tree(2))
    expect(screen.queryByTestId("favorite-added")).toBeNull()
    view.rerender(tree(3))
    expect(screen.getByTestId("favorite-added")).toBeTruthy()
    view.rerender(tree(2))
    expect(screen.queryByTestId("favorite-added")).toBeNull()
  })

  it("mantém a faixa superior", () => {
    renderHeader()

    expect(screen.getByText("Fragrâncias 100% Originais")).toBeTruthy()
    expect(screen.getByText("Parcele em até 12x")).toBeTruthy()
  })
})

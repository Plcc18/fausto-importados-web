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
  vi.unstubAllGlobals()
})

function renderHeader(overrides: Partial<Parameters<typeof StoreHeader>[0]> = {}) {
  const props = {
    gender: "todos" as const,
    onSale: false,
    bodySplash: null,
    favoritesCount: 0,
    cartCount: 0,
    onSelectGender: vi.fn(),
    onToggleSale: vi.fn(),
    onToggleBodySplash: vi.fn(),
    onOpenFavorites: vi.fn(),
    onOpenCart: vi.fn(),
    ...overrides,
  }
  render(
    <MemoryRouter>
      <StoreHeader {...props} />
    </MemoryRouter>,
  )
  return props
}

describe("StoreHeader", () => {
  it("avisa a loja ao escolher gênero, promoções, favoritos e carrinho", () => {
    const props = renderHeader()

    fireEvent.click(screen.getAllByRole("button", { name: "masculino" })[0])
    fireEvent.click(screen.getAllByRole("button", { name: "Promoções" })[0])
    fireEvent.click(screen.getByTitle("Meus favoritos"))
    fireEvent.click(screen.getByRole("button", { name: /Carrinho/ }))

    expect(props.onSelectGender).toHaveBeenCalledWith("masculino")
    expect(props.onToggleSale).toHaveBeenCalledOnce()
    expect(props.onOpenFavorites).toHaveBeenCalledOnce()
    expect(props.onOpenCart).toHaveBeenCalledOnce()
  })

  it("destaca o gênero e as promoções escolhidos", () => {
    renderHeader({ gender: "feminino", onSale: true })

    expect(screen.getAllByRole("button", { name: "feminino" })[0].className).toContain("bg-primary")
    expect(screen.getAllByRole("button", { name: "masculino" })[0].className).not.toContain("bg-primary")
    expect(screen.getAllByRole("button", { name: "Promoções" })[0].className).toContain("bg-primary")
  })

  it("mostra a quantidade de favoritos e de itens no carrinho", () => {
    renderHeader({ favoritesCount: 3, cartCount: 2 })

    expect(screen.getByTitle("Meus favoritos").textContent).toBe("3")
    expect(screen.getByText("itens")).toBeTruthy()
  })

  it("Body Splash vem antes de Feminino, no computador e no celular, e só quando há algum", () => {
    renderHeader()
    expect(screen.queryByRole("button", { name: "Body Splash" })).toBeNull()
    cleanup()

    const props = renderHeader({ bodySplash: true })
    const labels = (nav: HTMLElement) => within(nav).getAllByRole("button").map((b) => b.textContent)
    const order = ["Body Splash", "feminino", "masculino", "unissex", "Promoções"]
    expect(labels(screen.getByRole("navigation"))).toEqual(order)
    expect(screen.getByRole("button", { name: "Body Splash" }).className).toContain("bg-primary")

    fireEvent.click(screen.getByRole("button", { name: "Menu" }))
    const menu = within(screen.getByRole("dialog"))
    expect(labels(menu.getByRole("navigation"))).toEqual(order)
    fireEvent.click(menu.getByRole("button", { name: "Body Splash" }))
    expect(props.onToggleBodySplash).toHaveBeenCalledOnce()
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("no celular, o menu fecha depois de uma escolha", () => {
    const props = renderHeader()

    fireEvent.click(screen.getByRole("button", { name: "Menu" }))
    const menu = screen.getByRole("dialog")
    fireEvent.click(within(menu).getByRole("button", { name: "unissex" }))

    expect(props.onSelectGender).toHaveBeenCalledWith("unissex")
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("no celular, Promoções também avisa a loja e fecha o menu; favoritos ficam só no coração do topo", () => {
    const props = renderHeader({ favoritesCount: 2 })

    fireEvent.click(screen.getByRole("button", { name: "Menu" }))
    const menu = within(screen.getByRole("dialog"))
    expect(menu.queryByRole("button", { name: /Favoritos/i })).toBeNull()
    fireEvent.click(menu.getByRole("button", { name: "Promoções" }))

    expect(props.onToggleSale).toHaveBeenCalledOnce()
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("o coração diz o nome e quantos há", () => {
    renderHeader({ favoritesCount: 3 })
    expect(screen.getByRole("button", { name: "Meus favoritos (3)" })).toBeTruthy()
    cleanup()
    renderHeader()
    expect(screen.getByRole("button", { name: "Meus favoritos" })).toBeTruthy()
  })

  it("o coração reage quando um favorito entra, e não ao abrir a loja nem ao tirar", () => {
    const props = { gender: "todos" as const, onSale: false, bodySplash: null, cartCount: 0, onSelectGender: vi.fn(), onToggleSale: vi.fn(), onToggleBodySplash: vi.fn(), onOpenFavorites: vi.fn(), onOpenCart: vi.fn() }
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

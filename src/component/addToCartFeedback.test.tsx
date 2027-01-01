// @vitest-environment jsdom
/**
 * Confirmação visual ao adicionar ao carrinho: aviso na tela (card e modal de detalhes), "Adicionado" no botão do
 * card e a quantidade certa no carrinho.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import type { CampaignState } from "@/lib/campaign/store"

const campaignState = vi.hoisted(() => ({ current: { status: "ready", campaign: null } as CampaignState }))
vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => campaignState.current,
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const toastSuccess = vi.hoisted(() => vi.fn())
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: vi.fn() } }))

const { Store } = await import("./Store")
const { ShopProvider } = await import("./ShopProvider")

const CATALOG = [
  { id: "p1", name: "Bleu Intense", brand: "Marca", description: "d", price: 100, image: "/x.png", category: "MASCULINO",
    size: "100ml", inStock: true, stockQuantity: 5, olfactiveFamily: "floral" },
]

beforeEach(() => {
  localStorage.clear()
  toastSuccess.mockClear()
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ content: CATALOG }) }) as Response))
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false, onchange: null,
  }))
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  vi.unstubAllGlobals()
})

async function renderStore() {
  render(<MemoryRouter><ShopProvider><Store /></ShopProvider></MemoryRouter>)
  await act(async () => {})
  await screen.findAllByText("Bleu Intense")
}

const storedQuantity = () => JSON.parse(localStorage.getItem("perfumaria_cart") ?? "[]")

describe("confirmação ao adicionar ao carrinho", () => {
  it("no card: aviso com o nome do produto, botão \"Adicionado\" e volta ao normal depois", async () => {
    await renderStore()
    vi.useFakeTimers()
    const button = screen.getAllByRole("button", { name: /^Adicionar/ })[0]

    fireEvent.click(button)

    expect(toastSuccess).toHaveBeenCalledTimes(1)
    expect(toastSuccess.mock.calls[0][0]).toBe("Bleu Intense adicionado ao carrinho")
    expect(toastSuccess.mock.calls[0][1]).toMatchObject({ id: "cart-add", action: { label: "Ver carrinho" } })
    expect(button.textContent).toContain("Adicionado")

    await act(async () => { vi.advanceTimersByTime(2000) })
    expect(button.textContent).toContain("Adicionar")
    expect(button.textContent).not.toContain("Adicionado")
  })

  it("no modal de detalhes: um aviso só, com a quantidade escolhida", async () => {
    await renderStore()
    fireEvent.click(screen.getAllByRole("heading", { level: 3, name: "Bleu Intense" })[0])
    const dialog = await screen.findByRole("dialog")

    const plus = within(dialog).getAllByRole("button").find((b) => b.querySelector("svg.lucide-plus"))!
    fireEvent.click(plus)
    fireEvent.click(within(dialog).getByRole("button", { name: /Adicionar ao Carrinho/ }))

    expect(toastSuccess).toHaveBeenCalledTimes(1)
    expect(toastSuccess.mock.calls[0][0]).toBe("2× Bleu Intense adicionados ao carrinho")
    expect(JSON.stringify(storedQuantity())).toContain('"quantity":2')
  })

  it("\"Ver carrinho\" no aviso abre o carrinho", async () => {
    await renderStore()
    fireEvent.click(screen.getAllByRole("button", { name: /^Adicionar/ })[0])

    const { action } = toastSuccess.mock.calls[0][1] as { action: { onClick: () => void } }
    await act(async () => { action.onClick() })

    expect(await screen.findByRole("dialog")).toBeTruthy()
  })
})

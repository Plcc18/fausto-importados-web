// @vitest-environment jsdom
/**
 * Confirmação visual ao adicionar ao carrinho: aviso na tela, "Adicionado" no botão do
 * card e a quantidade certa no carrinho.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter, Routes } from "react-router-dom"
import type { CampaignState } from "@/lib/campaign/store"

const campaignState = vi.hoisted(() => ({ current: { status: "ready", campaign: null } as CampaignState }))
vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => campaignState.current,
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const toastSuccess = vi.hoisted(() => vi.fn())
const toastInfo = vi.hoisted(() => vi.fn())
const toastDismiss = vi.hoisted(() => vi.fn())
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: vi.fn(), info: toastInfo, dismiss: toastDismiss } }))

const { storeRoutes } = await import("./storeRoutes")

const CATALOG = [
  { id: "p1", name: "Bleu Intense", brand: "Marca", description: "d", price: 100, image: "/x.png", category: "MASCULINO",
    size: "100ml", inStock: true, stockQuantity: 5, olfactiveFamily: "floral" },
]

beforeEach(() => {
  localStorage.clear()
  toastSuccess.mockClear()
  toastDismiss.mockClear()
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
  render(<MemoryRouter initialEntries={["/perfumes"]}><Routes>{storeRoutes}</Routes></MemoryRouter>)
  await act(async () => {})
  await screen.findAllByText("Bleu Intense")
}

describe("confirmação ao adicionar ao carrinho", () => {
  it("no card: aviso com o nome do produto, botão \"Adicionado\" e volta ao normal depois", async () => {
    await renderStore()
    vi.useFakeTimers()
    const button = screen.getAllByRole("button", { name: /^Adicionar/ })[0]

    fireEvent.click(button)

    expect(toastSuccess).toHaveBeenCalledTimes(1)
    expect(toastSuccess.mock.calls[0][0]).toBe("Bleu Intense adicionado à sacola")
    expect(toastSuccess.mock.calls[0][1]).toMatchObject({ id: "cart-add", action: { label: "Ver sacola" } })
    expect(button.textContent).toContain("Adicionado")

    await act(async () => { vi.advanceTimersByTime(2000) })
    expect(button.textContent).toContain("Adicionar")
    expect(button.textContent).not.toContain("Adicionado")
  })

  it("no limite do estoque: não confirma o que não entrou, e avisa", async () => {
    await renderStore()
    const button = screen.getAllByRole("button", { name: /^Adicionar/ })[0]
    for (let i = 0; i < 6; i++) fireEvent.click(button) // há 5
    expect(toastSuccess).toHaveBeenCalledTimes(5)
    expect(toastInfo).toHaveBeenCalledTimes(1)
    expect(toastInfo.mock.calls[0][0]).toBe("Temos 5 unidades à pronta entrega")
    expect(JSON.parse(localStorage.getItem("perfumaria_cart")!)[0].quantity).toBe(5)
  })

  it("\"Ver carrinho\" no aviso abre o carrinho", async () => {
    await renderStore()
    fireEvent.click(screen.getAllByRole("button", { name: /^Adicionar/ })[0])

    const { action } = toastSuccess.mock.calls[0][1] as { action: { onClick: () => void } }
    await act(async () => { action.onClick() })

    expect(await screen.findByRole("dialog")).toBeTruthy()
  })

  it("abrir a sacola fecha o aviso, que cobriria o \"Finalizar Compra\" (C36)", async () => {
    await renderStore()
    fireEvent.click(screen.getAllByRole("button", { name: /^Adicionar/ })[0])
    expect(toastDismiss).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Sacola, 1 item" }))
    expect(toastDismiss).toHaveBeenCalledWith("cart-add")
  })
})

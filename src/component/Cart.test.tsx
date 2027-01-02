// @vitest-environment jsdom
import type { ComponentProps } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { Cart } from "./Cart"
import { notify } from "@/lib/notice"
import type { CartItem } from "@/lib/types"

vi.mock("@/lib/notice", () => ({ notify: vi.fn() }))

const items: CartItem[] = [{
  quantity: 2,
  product: {
    id: "p1", name: "Aventus", brand: "Creed", description: "Notas", price: 100, image: "http://img/x.png",
    category: "masculino", size: "100", olfactiveFamily: "floral", concentration: "", inStock: true,
  },
}]

let fetchMock: ReturnType<typeof vi.fn>
let openWindow: ReturnType<typeof vi.fn>
const onClear = vi.fn()
const onClose = vi.fn()

const sendOrder = (props: Partial<ComponentProps<typeof Cart>> = {}) => {
  render(<Cart isOpen onClose={onClose} items={items} onUpdateQuantity={() => {}} onRemove={() => {}} onClear={onClear} {...props} />)
  fireEvent.click(screen.getByRole("button", { name: /finalizar compra/i }))
  fireEvent.change(screen.getByLabelText("Nome completo"), { target: { value: "Maria" } })
  fireEvent.change(screen.getByLabelText(/^WhatsApp/), { target: { value: "85999999999" } })
  fireEvent.click(screen.getByRole("button", { name: "Enviar Pedido pelo WhatsApp" }))
}

beforeEach(() => {
  vi.mocked(notify).mockClear()
  onClear.mockClear()
  onClose.mockClear()
  fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
  openWindow = vi.fn()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("open", openWindow)
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("envio do pedido", () => {
  it("registra o pedido com Idempotency-Key, abre o WhatsApp e limpa o carrinho", async () => {
    sendOrder()

    await waitFor(() => expect(onClear).toHaveBeenCalled())
    expect(openWindow).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const headers = new Headers((fetchMock.mock.calls[0][1] as RequestInit).headers)
    expect(headers.get("Idempotency-Key")).toMatch(/^[A-Za-z0-9._:-]{16,100}$/)
  })

  it("pedido recusado (400): mantém o carrinho, não abre o WhatsApp e avisa", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "indisponível" }), { status: 400 }))

    sendOrder()

    await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ title: "Pedido não enviado" })))
    expect(onClear).not.toHaveBeenCalled()
    expect(openWindow).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled() // reabrir o carrinho o confere com o catálogo
  })

  it("envia o total que a pessoa está vendo, em centavos exatos (T43)", async () => {
    sendOrder({ items: [{ ...items[0], quantity: 3, product: { ...items[0].product, price: 79.9, originalPrice: 100 } }] })

    await waitFor(() => expect(openWindow).toHaveBeenCalled())
    const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string)
    expect(body.expectedTotal).toBe(239.7) // 79.9 * 3 = 239.70000000000002
    const message = decodeURIComponent(openWindow.mock.calls[0][0] as string)
    expect(message).toMatch(/R\$\s239,70/)
  })

  it.each([
    [false, "O preço mudou"],
    [true, "Isto é uma prévia"],
  ])("preço diferente do da API (409; prévia: %s): mantém o carrinho, não abre o WhatsApp e atualiza os preços", async (previewing, title) => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ code: "price_changed" }), { status: 409 }))
    const onPriceChanged = vi.fn()

    sendOrder({ onPriceChanged, previewing })

    await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ title })))
    expect(onPriceChanged).toHaveBeenCalledTimes(1)
    expect(openWindow).not.toHaveBeenCalled()
    expect(onClear).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it("falta de estoque (409): não abre o WhatsApp nem fecha a sacola, e repassa o que resta", async () => {
    const left = [{ productId: "p1", available: 1 }]
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ code: "insufficient_stock", items: left }), { status: 409 }))
    const onShortage = vi.fn()

    sendOrder({ onShortage })

    await waitFor(() => expect(onShortage).toHaveBeenCalledWith(left))
    for (const fn of [openWindow, onClear, onClose, notify]) expect(fn).not.toHaveBeenCalled()
    expect(screen.queryByText("Finalizar seu Pedido")).toBeNull()
  })

  it("outro 409 (sem price_changed) não impede a venda pelo WhatsApp", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 409 }))

    sendOrder()

    await waitFor(() => expect(openWindow).toHaveBeenCalledTimes(1))
  })

  it.each([429, 500])("falha do servidor (%i) não impede a venda pelo WhatsApp", async (status) => {
    fetchMock.mockResolvedValue(new Response("{}", { status }))

    sendOrder()

    await waitFor(() => expect(openWindow).toHaveBeenCalledTimes(1))
    expect(onClear).toHaveBeenCalled()
  })

  it("sem rede, o pedido também segue pelo WhatsApp", async () => {
    fetchMock.mockRejectedValue(new TypeError("sem rede"))

    sendOrder()

    await waitFor(() => expect(openWindow).toHaveBeenCalledTimes(1))
  })
})

describe("limite de estoque", () => {
  const limited = (quantity: number, availableQuantity?: number) => [{ quantity, product: { ...items[0].product, availableQuantity } }]
  const renderCart = (props: Partial<ComponentProps<typeof Cart>>) => {
    const onUpdateQuantity = vi.fn()
    render(<Cart isOpen onClose={onClose} items={items} onUpdateQuantity={onUpdateQuantity} onRemove={() => {}} onClear={onClear} {...props} />)
    return onUpdateQuantity
  }
  const more = () => fireEvent.click(screen.getByRole("button", { name: "Aumentar a quantidade de Aventus" }))

  it("o \"+\" no limite não aumenta: diz quanto há e oferece o WhatsApp, só então", () => {
    const onUpdateQuantity = renderCart({ items: limited(1, 1) })
    expect(screen.queryByText(/pronta entrega/)).toBeNull()

    more()

    expect(onUpdateQuantity).not.toHaveBeenCalled()
    expect(screen.getByText(/Temos 1 unidade à pronta entrega/)).toBeTruthy()
    const link = screen.getByRole("link", { name: "Fale com a gente no WhatsApp" }) as HTMLAnchorElement
    expect(decodeURIComponent(link.href)).toContain("Aventus")
  })

  it.each([[1, 2], [7, undefined]])("abaixo do limite (%s de %s), aumenta", (quantity, available) => {
    const onUpdateQuantity = renderCart({ items: limited(quantity, available) })
    more()
    expect(onUpdateQuantity).toHaveBeenCalledWith("p1", quantity + 1)
  })

  it("explica o que mudou na sacola", () => {
    renderCart({ items: [], stockChanges: [{ id: "a", name: "Asad", available: 2 }, { id: "b", name: "Yara", available: 0 }] })
    expect(screen.getByText("Só temos 2 unidades de Asad.")).toBeTruthy()
    expect(screen.getByText("Yara acabou e saiu da sacola.")).toBeTruthy()
  })
})

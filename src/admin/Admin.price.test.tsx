// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { Admin } from "./Admin"
import { authClient } from "@/lib/auth"
import { notify } from "@/lib/notice"

vi.mock("@/admin/useAdminPushNotifications", () => ({
  useAdminPushNotifications: () => ({ pendingCount: 0, poll: vi.fn() }),
}))
vi.mock("@/admin/NotificationsPanel", () => ({ NotificationsPanel: () => null }))
vi.mock("@/lib/notice", () => ({ notify: vi.fn() }))

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const product = {
  id: "p1", name: "Aventus", brand: "Creed", description: "Notas", price: 100, image: "http://img/x.png",
  category: "MASCULINO", size: "100", olfactiveFamily: "FLORAL", featured: false, inStock: true, stockQuantity: 7,
}
/** Dado antigo fora da regra: preço original menor que o preço (não pode aparecer como promoção). */
const broken = { ...product, id: "p2", name: "Baccarat", price: 300, originalPrice: 250 }
const onSale = { ...product, id: "p3", name: "Sauvage", price: 200, originalPrice: 260 }

let fetchMock: ReturnType<typeof vi.fn>

const writes = () =>
  fetchMock.mock.calls
    .filter(([url, init]) => String(url).includes("/api/product") && ["POST", "PUT"].includes((init as RequestInit | undefined)?.method ?? ""))
    .map(([, init]) => {
      const body = (init as RequestInit).body
      return JSON.parse(body instanceof FormData ? String(body.get("product")) : String(body))
    })

const warnedPrice = () =>
  expect(notify).toHaveBeenCalledWith(expect.objectContaining({ icon: "warning", title: "Preço original inválido" }))

beforeEach(async () => {
  localStorage.clear()
  vi.mocked(notify).mockClear()
  fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = new URL(url, "http://localhost").pathname
    const method = init.method ?? "GET"
    if (path === "/auth/login") return json({ status: "AUTHENTICATED", accessToken: "access-1", expiresIn: 900 })
    if (path === "/api/orders/sales-stats") return json({ day: 0, month: 0, year: 0 })
    if (path === "/api/upload") return json({ url: "http://img/novo.png" })
    if (path === "/api/product" && method === "GET") return json({ content: [{ ...product, version: 3 }, { ...broken, version: 1 }, { ...onSale, version: 1 }] })
    if (path === "/api/product" && method === "POST") return json({ message: "ok" }, 201)
    if (/^\/api\/product\/p\d$/.test(path) && method === "PUT") return json({ message: "ok" })
    throw new Error(`rota inesperada: ${method} ${path}`)
  })
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false, onchange: null,
  }))
  URL.createObjectURL = vi.fn(() => "blob:previa")
  URL.revokeObjectURL = vi.fn()
  await authClient.login("dono@loja.com", "x")
})

afterEach(() => {
  cleanup()
  authClient.dispose()
  vi.unstubAllGlobals()
})

// O painel inteiro, com o diálogo: com muitos arquivos em paralelo isso passa do prazo padrão (5 s)
describe("preço original (T35)", { timeout: 30_000 }, () => {
  async function edit(name: string) {
    render(<MemoryRouter><Admin /></MemoryRouter>)
    const row = (await screen.findAllByText(name))[0].closest("tr")!
    fireEvent.click(within(row).getAllByRole("button")[0]) // lápis
    return screen.findByRole("dialog")
  }
  const setPrice = (dialog: HTMLElement, label: string, value: string) =>
    fireEvent.change(within(dialog).getByLabelText(label), { target: { value } })

  it.each([
    ["menor", "90"],
    ["igual", "100"],
  ])("preço original %s que o preço: avisa e não envia", async (_, value) => {
    const dialog = await edit("Aventus")
    setPrice(dialog, "Preço Original (R$)", value)

    fireEvent.submit(dialog.querySelector("form")!)

    warnedPrice()
    expect(writes()).toHaveLength(0)
    expect(screen.getByRole("dialog")).toBe(dialog)
  })

  it("maior que o preço salva; vazio salva sem promoção", async () => {
    const dialog = await edit("Aventus")
    setPrice(dialog, "Preço Original (R$)", "150")
    fireEvent.submit(dialog.querySelector("form")!)
    await waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0]).toMatchObject({ price: 100, originalPrice: 150 })
    cleanup()

    const again = await edit("Sauvage")
    setPrice(again, "Preço Original (R$)", "")
    fireEvent.submit(again.querySelector("form")!)
    await waitFor(() => expect(writes()).toHaveLength(2))
    expect(writes()[1]).toMatchObject({ price: 200, originalPrice: null })
    expect(notify).not.toHaveBeenCalledWith(expect.objectContaining({ title: "Preço original inválido" }))
  })

  it("baixar o preço até o preço original também avisa", async () => {
    const dialog = await edit("Sauvage")
    setPrice(dialog, "Preço (R$)", "260")

    fireEvent.submit(dialog.querySelector("form")!)

    warnedPrice()
    expect(writes()).toHaveLength(0)
  })

  it("na lista, só risca o preço original de quem está de fato em promoção", async () => {
    render(<MemoryRouter><Admin /></MemoryRouter>)
    const row = async (name: string) => (await screen.findAllByText(name))[0].closest("tr")!

    expect((await row("Sauvage")).textContent).toContain("R$ 260,00")
    expect((await row("Baccarat")).textContent).not.toContain("R$ 250,00")
    expect((await row("Baccarat")).querySelector(".line-through")).toBeNull()
  })

  it("filtro \"Promoções\" do painel usa a mesma regra", async () => {
    render(<MemoryRouter><Admin /></MemoryRouter>)
    await screen.findAllByText("Baccarat")

    fireEvent.click(screen.getByRole("button", { name: "Promoções" }))

    await waitFor(() => expect(screen.queryAllByText("Baccarat")).toHaveLength(0))
    expect(screen.queryAllByText("Aventus")).toHaveLength(0)
    expect(screen.getAllByText("Sauvage").length).toBeGreaterThan(0)
  })
})

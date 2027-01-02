// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

const authFetch = vi.hoisted(() => vi.fn())
const sensitiveFetch = vi.hoisted(() => vi.fn())
const success = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth", () => ({ authFetch }))
vi.mock("@/admin/sensitive", () => ({ sensitiveFetch, SENSITIVE_NOT_DONE: "Nada foi alterado." }))
vi.mock("sonner", () => ({ toast: { success } }))
const { StoreWhatsappDialog } = await import("./StoreWhatsappDialog")

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const current = { whatsapp: "5585996375030", confirmedAt: null, test: null, version: 3 }
const testing = { ...current, version: 4, test: { whatsapp: "5585988887777", code: "012345", expiresAt: "2027-01-02T12:30:00Z" } }
const sent = () => sensitiveFetch.mock.calls.map(([url, init]) => [new URL(url, "http://x").pathname, JSON.parse(init.body)])

async function open(contact: unknown = current) {
  authFetch.mockImplementation(async () => json(contact))
  render(<StoreWhatsappDialog />)
  fireEvent.click(screen.getByRole("button", { name: "WhatsApp" }))
  await screen.findByText("Número atual")
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  for (const mock of [authFetch, sensitiveFetch, success]) mock.mockReset()
  vi.unstubAllGlobals()
})

it("testa o número novo, abre a conversa com ele e só troca com o código", async () => {
  await open()
  expect(screen.getByText("Ainda não testado")).toBeTruthy()
  sensitiveFetch.mockResolvedValueOnce(json(testing))
    .mockResolvedValueOnce(json({ ...current, whatsapp: "5585988887777", confirmedAt: "2027-01-02T12:00:00Z", version: 5 }))

  type("Número para testar", "+55 85 98888-7777")
  click("Testar")

  const link = (await screen.findByRole("link", { name: "Abrir o WhatsApp" })) as HTMLAnchorElement
  expect(link.href.startsWith("https://wa.me/5585988887777?text=")).toBe(true)
  expect(decodeURIComponent(link.href)).toContain("Código: 012345")
  expect(screen.queryByText(/012345/)).toBeNull() // só na mensagem: o admin precisa ver se ela chegou

  type("Código", "012345")
  click("Confirmar")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(sent()).toEqual([
    ["/api/admin/store-contact/test", { whatsapp: "(85) 98888-7777", version: 3 }],
    ["/api/admin/store-contact", { code: "012345", version: 4 }],
  ])
  expect(success).toHaveBeenCalledWith(expect.stringContaining("(85) 98888-7777"))
})

it("código errado: avisa e continua no teste", async () => {
  await open(testing)
  sensitiveFetch.mockResolvedValueOnce(json({ fields: [{ field: "code", message: "Código incorreto." }] }, 400))
  type("Código", "999999")
  click("Confirmar")
  expect(await screen.findByText("Código incorreto.")).toBeTruthy()
  expect(screen.getByText("Testando (85) 98888-7777")).toBeTruthy()
})

it("reabrir o painel retoma o teste, e dá para testar outro número", async () => {
  await open(testing)
  expect(screen.getByText("Testando (85) 98888-7777")).toBeTruthy()
  click("Testar outro número")
  expect((screen.getByLabelText("Número para testar") as HTMLInputElement).value).toBe("(85) 98888-7777")
})

it.each([
  ["whatsapp_test_expired", "O teste venceu. Comece de novo."],
  ["version_conflict", "O WhatsApp da loja foi alterado em outro lugar. Os dados atuais foram carregados."],
])("%s: avisa e carrega os dados atuais", async (code, message) => {
  await open(testing)
  authFetch.mockImplementation(async () => json(current))
  sensitiveFetch.mockResolvedValueOnce(json({ code }, 409))
  type("Código", "012345")
  click("Confirmar")
  expect(await screen.findByText(message)).toBeTruthy()
  expect(await screen.findByLabelText("Número para testar")).toBeTruthy()
})

it("sem confirmar a identidade, nada muda", async () => {
  await open()
  sensitiveFetch.mockResolvedValueOnce(json({ code: "reauth_required" }, 403))
  click("Testar")
  expect(await screen.findByText("Nada foi alterado.")).toBeTruthy()
  expect(screen.getByLabelText("Número para testar")).toBeTruthy()
})

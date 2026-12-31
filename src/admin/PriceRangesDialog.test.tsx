// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

const authFetch = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth", () => ({ authFetch }))
const { PriceRangesDialog } = await import("./PriceRangesDialog")

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const current = { gift: { min: 20, max: 100 }, luxury: { min: 200, max: null }, version: 3 }
const puts = () => authFetch.mock.calls.filter(([, init]) => init?.method === "PUT").map(([, init]) => JSON.parse(init.body))
const inputs = () => (screen.getAllByRole("spinbutton") as HTMLInputElement[])

/** `replies`: respostas às gravações, na ordem. */
async function open(...replies: Response[]) {
  authFetch.mockImplementation(async (_url: string, init?: RequestInit) => init?.method === "PUT" ? replies.shift()! : json(current))
  render(<PriceRangesDialog />)
  fireEvent.click(screen.getByRole("button", { name: "Faixas de preço" }))
  await screen.findAllByRole("spinbutton")
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  authFetch.mockReset()
  vi.unstubAllGlobals()
})

it("mostra os valores atuais e salva com a versão; lado vazio vai sem limite", async () => {
  await open(json({ ...current, version: 4 }))
  expect(inputs().map((i) => i.value)).toEqual(["20", "100", "200", ""])

  fireEvent.change(inputs()[0], { target: { value: "" } })
  fireEvent.change(inputs()[1], { target: { value: "79.9" } })
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }))

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(puts()).toEqual([{ gift: { min: null, max: 79.9 }, luxury: { min: 200, max: null }, version: 3 }])
})

it("mostra em cada campo por que a API recusou, sem fechar nem perder o que foi digitado", async () => {
  await open(json({ fields: [{ field: "gift.max", message: "O máximo não pode ser menor que o mínimo." }] }, 400))
  fireEvent.change(inputs()[1], { target: { value: "5" } })
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }))

  expect(await screen.findByText("O máximo não pode ser menor que o mínimo.")).toBeTruthy()
  expect(inputs()[1].value).toBe("5")
  expect(inputs()[1].getAttribute("aria-invalid")).toBe("true")
})

it("alterada em outro lugar: avisa e carrega os valores atuais, sem sobrescrever", async () => {
  await open(json({ code: "version_conflict" }, 409))
  fireEvent.change(inputs()[0], { target: { value: "1" } })
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }))

  expect(await screen.findByText(/alteradas em outro lugar/)).toBeTruthy()
  await waitFor(() => expect(inputs()[0].value).toBe("20"))
  expect(puts()).toHaveLength(1)
})

it("sem conseguir carregar, não deixa salvar e oferece tentar de novo", async () => {
  authFetch.mockResolvedValueOnce(json({}, 500)).mockResolvedValue(json(current))
  render(<PriceRangesDialog />)
  fireEvent.click(screen.getByRole("button", { name: "Faixas de preço" }))

  const retry = await screen.findByRole("button", { name: "Tentar de novo" })
  expect((screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(retry)
  expect(await screen.findAllByRole("spinbutton")).toHaveLength(4)
})

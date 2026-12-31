// @vitest-environment jsdom
/** Painel de novidades: criar, editar, desligar, excluir e marcar um produto a partir da lista de produtos. */
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { authClient } from "@/lib/auth"
import { NoticeHost } from "@/component/NoticeHost"
import { dismissNotice } from "@/lib/notice"
import { Launches } from "./Launches"
import type { LaunchDetail } from "./api"

const json = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status })
const PRODUCTS = ["Khanjar", "Afeef", "Sauvage"].map((name, i) => ({
  id: `p${i + 1}`, name, brand: "Marca", size: "100", price: 100, image: "/x.png", category: "UNISSEX",
  olfactiveFamily: "FLORAL", inStock: true, stockQuantity: 5,
}))

let server: LaunchDetail[]
let writes: { method: string; url: string; body: Record<string, unknown> | null; key: string | null }[]
let answer: ((method: string) => Response | Promise<Response>) | null

const renderPage = async (path = "/admin/novidades") => {
  render(<MemoryRouter initialEntries={[path]}><NoticeHost /><Launches /></MemoryRouter>)
  await screen.findByRole("button", { name: "Nova" })
}
const type = (value: string) => fireEvent.change(screen.getByLabelText("Nome da novidade"), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }))

beforeEach(async () => {
  localStorage.clear()
  server = [{ id: "l1", title: "Coleção Body Splash", active: true, productIds: ["p1", "p2"], version: 3 }]
  writes = []
  answer = null
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const { pathname } = new URL(url, "http://localhost")
    const method = init.method ?? "GET"
    if (pathname === "/auth/login") return json({ status: "AUTHENTICATED", accessToken: "a", expiresIn: 900 })
    if (pathname === "/auth/me") return json({ email: "dono@loja.com", role: "ADMIN" })
    if (pathname === "/api/product") return json({ content: PRODUCTS })
    if (method === "GET") return json(server)
    writes.push({ method, url, body: init.body ? JSON.parse(String(init.body)) : null, key: new Headers(init.headers).get("Idempotency-Key") })
    return answer ? answer(method) : json({}, method === "DELETE" ? 204 : 200)
  }))
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
  await authClient.login("dono@loja.com", "x")
  await authClient.loadProfile()
})
afterEach(() => {
  cleanup()
  dismissNotice() // o aviso é global: não pode passar para o próximo teste
  authClient.dispose()
  vi.unstubAllGlobals()
})

it("cria com o nome escolhido e os produtos marcados, na ordem", async () => {
  await renderPage()
  click("Nova")
  type("Coleção Verão")
  click("Escolher produtos")
  const picker = await screen.findByRole("dialog")
  fireEvent.click(within(picker).getByRole("checkbox", { name: /Sauvage/ }))
  fireEvent.click(within(picker).getByRole("checkbox", { name: /Khanjar/ }))
  fireEvent.click(within(picker).getByRole("button", { name: "Adicionar 2 produtos" }))
  expect(screen.queryByText(/desconto/i)).toBeNull() // desconto é só das campanhas
  click("Salvar")

  await screen.findByTestId("launch-l1") // voltou à lista
  expect(writes).toHaveLength(1)
  expect(writes[0]).toMatchObject({ method: "POST", body: { title: "Coleção Verão", active: true, productIds: ["p3", "p1"] } })
  expect(writes[0].key).toBeTruthy()
})

it("falha de rede ao criar: o que foi digitado fica, e a nova tentativa usa a mesma chave", async () => {
  await renderPage()
  click("Nova")
  type("Coleção Verão")
  answer = () => Promise.reject(new TypeError("sem rede"))
  click("Salvar")
  await waitFor(() => expect(writes).toHaveLength(1))
  fireEvent.click(await screen.findByRole("button", { name: "OK" }))
  expect((screen.getByLabelText("Nome da novidade") as HTMLInputElement).value).toBe("Coleção Verão")

  answer = null
  click("Salvar")
  await screen.findByTestId("launch-l1")
  expect(writes[1].key).toBe(writes[0].key)
})

it("edita e desliga enviando a versão lida", async () => {
  await renderPage()
  click("Editar Coleção Body Splash")
  fireEvent.click(screen.getByRole("checkbox", { name: "Mostrar na loja" }))
  click(/Tirar da coleção: Khanjar/)
  click("Salvar")

  await screen.findByTestId("launch-l1")
  expect(writes[0]).toMatchObject({ method: "PUT", body: { title: "Coleção Body Splash", active: false, productIds: ["p2"], version: 3 } })
})

it("mostra a recusa da API no campo", async () => {
  await renderPage()
  click("Nova")
  answer = () => json({ fields: [{ field: "title", message: "Preencha este campo." }] }, 400)
  click("Salvar")

  expect(await screen.findByText("Preencha este campo.")).toBeTruthy()
})

it("conflito de versão: avisa, volta à lista atualizada e não sobrescreve", async () => {
  await renderPage()
  click("Editar Coleção Body Splash")
  server = [{ ...server[0], title: "Mudou em outra aba", version: 4 }]
  answer = () => json({ code: "version_conflict" }, 409)
  click("Salvar")

  expect(await screen.findByText("Mudou em outra aba")).toBeTruthy()
  expect(writes).toHaveLength(1)
})

it("exclui só depois de confirmar", async () => {
  await renderPage()
  click("Excluir Coleção Body Splash")
  const dialog = await screen.findByRole("dialog")
  expect(writes).toHaveLength(0)
  server = []
  fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }))

  expect(await screen.findByText(/Nenhuma novidade ainda/)).toBeTruthy()
  expect(writes[0]).toMatchObject({ method: "DELETE" })
  expect(writes[0].url).toContain("/l1?version=3")
})

it("vindo de um produto: pergunta onde colocar e já o deixa na novidade escolhida", async () => {
  await renderPage("/admin/novidades?produto=p3")
  expect(screen.getByRole("status").textContent).toContain("Sauvage")
  click("Adicionar aqui")
  click("Salvar")

  await waitFor(() => expect(writes[0]?.body).toMatchObject({ productIds: ["p1", "p2", "p3"] }))
  await waitFor(() => expect(screen.queryByText(/Escolha em qual novidade/)).toBeNull())
})

it("produto que já está na novidade não é repetido", async () => {
  await renderPage("/admin/novidades?produto=p1")
  expect((screen.getByRole("button", { name: "Já está nela" }) as HTMLButtonElement).disabled).toBe(true)
})

// @vitest-environment jsdom
/** O WhatsApp trocado no painel chega aos links da loja; sem resposta da API, vale o último conhecido. */
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { act, cleanup, render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { useWhatsapp } from "@/lib/whatsapp"

vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => ({ status: "ready", campaign: null }),
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const { ShopLayout } = await import("./ShopProvider")

const CACHE = "fausto_store_contact_v1"
const Page = () => <a href={useWhatsapp().whatsappLink("oi")}>Dúvida</a>

/** `contact`: resposta de /api/store-contact; `null` = a API ainda não tem a rota. */
async function open(contact: unknown) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/store-contact")) return { ok: contact !== null, status: contact === null ? 401 : 200, json: async () => contact } as Response
    return { ok: true, status: 200, json: async () => (url.endsWith("/api/product") ? { content: [] } : {}) } as Response
  }))
  render(<MemoryRouter><Routes><Route element={<ShopLayout />}><Route path="/" element={<Page />} /></Route></Routes></MemoryRouter>)
  await act(async () => {})
}
const numbers = () => [
  screen.getByRole("link", { name: "Dúvida" }), screen.getByTitle("WhatsApp"), screen.getByRole("link", { name: /^\(\d\d\)/ }),
].map((a) => new URL((a as HTMLAnchorElement).href).pathname.slice(1))

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("o número da API vale nas páginas e no rodapé, e fica guardado", async () => {
  await open({ whatsapp: "5585988887777" })
  expect(new Set(numbers())).toEqual(new Set(["5585988887777"]))
  expect(screen.getByText("(85) 98888-7777")).toBeTruthy()
  expect(localStorage.getItem(CACHE)).toContain("5585988887777")
})

it("API sem a rota: o último conhecido; sem nenhum, o de sempre", async () => {
  localStorage.setItem(CACHE, JSON.stringify({ whatsapp: "5585988887777" }))
  await open(null)
  expect(new Set(numbers())).toEqual(new Set(["5585988887777"]))
  cleanup()
  localStorage.clear()
  await open(null)
  expect(screen.getByText("(85) 99637-5030")).toBeTruthy()
})

it("resposta estranha não quebra os links", async () => {
  await open({ whatsapp: "javascript:alert(1)" })
  expect(screen.getByText("(85) 99637-5030")).toBeTruthy()
})

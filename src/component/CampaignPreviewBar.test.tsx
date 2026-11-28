// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom"
import type { FetchPreview } from "@/lib/campaign/preview"
import type { StoreCampaign } from "@/lib/campaign/types"

const ID = "00000000-0000-4000-8000-0000000000c1"

// A prévia nasce do endereço com que a aba abriu: precisa estar na URL antes de os módulos carregarem
window.history.replaceState(null, "", `/?previa=${ID}`)

const previewCampaign: StoreCampaign = {
  id: ID,
  type: null,
  theme: {
    dark: {
      background: "#101010", foreground: "#FAFAFA", primary: "#E0242F", primaryForeground: "#FFFFFF", accent: "#222222",
      surface: null, mutedForeground: null, border: null, badge: null, badgeForeground: null, gold: null,
    },
    light: null,
  },
  content: { topBar: { text: "Faixa da prévia", link: null }, hero: null, promoImages: [], decorations: [] },
  collections: [{ title: "Coleção da prévia", slug: "previa-colecao", position: 0, productIds: ["p1"] }],
}

const mocks = vi.hoisted(() => ({
  fetchPreview: null as unknown as ReturnType<typeof vi.fn<FetchPreview>>,
}))
vi.mock("@/admin/campaigns/preview", () => ({
  fetchCampaignPreview: (...args: Parameters<FetchPreview>) => mocks.fetchPreview(...args),
}))

const { authClient } = await import("@/lib/auth")
const { CAMPAIGN_CACHE_KEY } = await import("@/lib/campaign/store")
const { ACTIVE_CAMPAIGN_PATH } = await import("@/lib/campaign/client")
const { PREVIEW_SESSION_KEY } = await import("@/lib/campaign/preview")
const { CAMPAIGN_THEME_ATTRIBUTE } = await import("@/lib/campaign/theme")
const { CampaignThemeHost } = await import("./CampaignTheme")
const { CampaignPreviewBar } = await import("./CampaignPreviewBar")
const { Store } = await import("./Store")

const products = [{
  id: "p1", name: "Bleu Intense", brand: "Marca", description: "d", price: 100, image: "/x.png",
  category: "MASCULINO", size: "100ml", inStock: true, stockQuantity: 5, olfactiveFamily: "floral",
}]

const liveCampaign = {
  id: "00000000-0000-4000-8000-0000000000aa", type: "BLACK_FRIDAY",
  startsAt: "2026-01-01T00:00:00Z", endsAt: "2099-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
  theme: previewCampaign.theme, content: { topBar: { text: "Faixa no ar", link: null } }, collections: [],
}

const fetchMock = vi.fn(async (url: string) => {
  const body = String(url).includes(ACTIVE_CAMPAIGN_PATH)
    ? { serverTime: new Date().toISOString(), nextChangeAt: null, campaign: liveCampaign }
    : { content: products }
  return { ok: true, status: 200, headers: new Headers(), json: async () => body } as unknown as Response
})
const activeCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).includes(ACTIVE_CAMPAIGN_PATH))

function LocationProbe() {
  const { search } = useLocation()
  return <output data-testid="search">{search}</output>
}

async function renderStore() {
  render(
    <MemoryRouter initialEntries={[`/?previa=${ID}`]}>
      <CampaignThemeHost />
      <Routes>
        <Route path="/" element={<Store />} />
      </Routes>
      <CampaignPreviewBar />
      <LocationProbe />
    </MemoryRouter>,
  )
  await act(async () => {})
  await act(async () => {})
}

beforeEach(() => {
  localStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false, onchange: null,
  }))
  mocks.fetchPreview = vi.fn<FetchPreview>(async () => ({ ok: true, campaign: previewCampaign }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("prévia da campanha na loja (T33)", () => {
  it("admin vê a campanha da prévia; a campanha no ar não é buscada nem o cache público gravado", async () => {
    vi.spyOn(authClient, "restoreSession").mockResolvedValue({
      kind: "ok", profile: { email: "admin@fausto.com", role: "ADMIN" } as never,
    })
    await renderStore()

    expect(screen.getByText("Faixa da prévia")).toBeTruthy()
    expect(screen.getByRole("heading", { name: "Coleção da prévia" })).toBeTruthy()
    expect(screen.getByRole("complementary", { name: "Modo prévia" }).textContent).toContain("só você vê esta versão")
    expect(document.documentElement.hasAttribute(CAMPAIGN_THEME_ATTRIBUTE)).toBe(true)
    expect(mocks.fetchPreview).toHaveBeenCalledWith(ID, expect.any(AbortSignal))
    expect(activeCalls()).toHaveLength(0)
    expect(localStorage.getItem(CAMPAIGN_CACHE_KEY)).toBeNull()
    expect(sessionStorage.getItem(PREVIEW_SESSION_KEY)).toBe(ID)

    // Abrir uma coleção mantém a prévia
    fireEvent.click(screen.getByRole("button", { name: /Ver todos/ }))
    expect(screen.getByTestId("search").textContent).toContain("colecao=previa-colecao")
    expect(screen.getByText("Faixa da prévia")).toBeTruthy()

    // Sair: volta para a loja no ar, sem o ?previa= (e mantendo a coleção aberta)
    fireEvent.click(screen.getByRole("button", { name: "Sair da prévia" }))
    await act(async () => {})
    await act(async () => {})

    expect(screen.queryByRole("complementary", { name: "Modo prévia" })).toBeNull()
    expect(screen.getByTestId("search").textContent).not.toContain("previa=")
    expect(sessionStorage.getItem(PREVIEW_SESSION_KEY)).toBeNull()
    expect(activeCalls().length).toBeGreaterThan(0)
    expect(screen.getByText("Faixa no ar")).toBeTruthy()
  })
})

describe("prévia sem acesso ou com falha", () => {
  // Cada teste abre uma aba nova: módulos (e a prévia, que é única por aba) carregados de novo
  async function freshTab() {
    sessionStorage.clear()
    vi.resetModules()
    const auth = await import("@/lib/auth")
    const theme = await import("./CampaignTheme")
    const bar = await import("./CampaignPreviewBar")
    const store = await import("./Store")
    return { authClient: auth.authClient, CampaignThemeHost: theme.CampaignThemeHost, CampaignPreviewBar: bar.CampaignPreviewBar, Store: store.Store }
  }

  async function renderTab(modules: Awaited<ReturnType<typeof freshTab>>) {
    const { CampaignThemeHost: Theme, CampaignPreviewBar: Bar, Store: Page } = modules
    render(
      <MemoryRouter initialEntries={[`/?previa=${ID}`]}>
        <Theme />
        <Routes>
          <Route path="/" element={<Page />} />
        </Routes>
        <Bar />
      </MemoryRouter>,
    )
    await act(async () => {})
    await act(async () => {})
  }

  it("visitante sem sessão: loja sem campanha (nem a do ar) e convite para entrar, voltando à prévia", async () => {
    const modules = await freshTab()
    vi.spyOn(modules.authClient, "restoreSession").mockResolvedValue({ kind: "anonymous" })
    await renderTab(modules)

    const bar = screen.getByRole("complementary", { name: "Modo prévia" })
    expect(bar.textContent).toContain("só para administradores")
    expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe(
      `/entrar?next=${encodeURIComponent(`/?previa=${ID}`)}`,
    )
    expect(mocks.fetchPreview).not.toHaveBeenCalled()
    expect(screen.queryByText("Faixa no ar")).toBeNull()
    expect(activeCalls()).toHaveLength(0)
  })

  it("falha ao buscar: \"Tentar de novo\" busca outra vez", async () => {
    const modules = await freshTab()
    vi.spyOn(modules.authClient, "restoreSession").mockResolvedValue({
      kind: "ok", profile: { email: "admin@fausto.com", role: "ADMIN" } as never,
    })
    mocks.fetchPreview = vi.fn<FetchPreview>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ ok: true, campaign: previewCampaign })
    await renderTab(modules)
    expect(screen.getByRole("complementary", { name: "Modo prévia" }).textContent).toContain("Não foi possível")

    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }))
    await act(async () => {})
    await act(async () => {})

    expect(screen.getByText("Faixa da prévia")).toBeTruthy()
  })
})

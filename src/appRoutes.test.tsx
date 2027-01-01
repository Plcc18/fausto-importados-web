// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { App } from "@/App"
import { authClient } from "@/lib/auth"
import { activeCampaignStore } from "@/lib/campaign/useActiveCampaign"
import { isCampaignThemeRoute } from "@/lib/campaign/theme"
import { ERROR_ROUTE_CODES, ROUTES } from "@/routes"

/**
 * Toda rota de `routes.ts` precisa do `<Route>` correspondente no `App.tsx` (o `vercel.json` é conferido em
 * `routes.test.ts`) e de uma decisão sobre o tema de campanha.
 */

// Telas carregadas sob demanda: aqui só importa qual delas cada endereço abre
vi.mock("@/admin/Admin", () => ({ Admin: () => <div data-testid="screen">painel</div> }))
vi.mock("@/admin/SalesReport", () => ({ SalesReport: () => <div data-testid="screen">relatório</div> }))
vi.mock("@/admin/AdminUsers", () => ({ AdminUsers: () => <div data-testid="screen">administradores</div> }))
vi.mock("@/admin/campaigns/Campaigns", () => ({ Campaigns: () => <div data-testid="screen">campanhas</div> }))
vi.mock("@/admin/launches/Launches", () => ({ Launches: () => <div data-testid="screen">novidades</div> }))
vi.mock("@/component/Login", () => ({ Login: () => <div data-testid="screen">entrar</div> }))

const NOT_FOUND = "Esta fragrância não está por aqui."

/** O que cada rota mostra e se o tema de campanha vale nela (decisão T02: só nas páginas públicas). */
const SCREENS: Record<keyof typeof ROUTES, { shows: { heading: string | RegExp } | { screen: string }; themed: boolean }> = {
  home: { shows: { heading: /./ }, themed: true },
  perfumes: { shows: { heading: "Perfumes" }, themed: true },
  bodySplash: { shows: { heading: "Body Splash" }, themed: true },
  sale: { shows: { heading: "Promoções" }, themed: true },
  search: { shows: { heading: "Todos os produtos" }, themed: true },
  terms: { shows: { heading: "Termos de Uso" }, themed: true },
  privacy: { shows: { heading: "Política de Privacidade" }, themed: true },
  cookies: { shows: { heading: /Cookies/ }, themed: true },
  login: { shows: { screen: "entrar" }, themed: false },
  admin: { shows: { screen: "painel" }, themed: false },
  adminReport: { shows: { screen: "relatório" }, themed: false },
  adminUsers: { shows: { screen: "administradores" }, themed: false },
  adminCampaigns: { shows: { screen: "campanhas" }, themed: false },
  adminLaunches: { shows: { screen: "novidades" }, themed: false },
}

const names = Object.keys(ROUTES) as (keyof typeof ROUTES)[]
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/auth/refresh")) return json({ accessToken: "access-1", expiresIn: 900 })
      if (url.endsWith("/auth/me")) return json({ email: "dono@loja.com", role: "ADMIN" })
      return new Promise<Response>(() => {}) // catálogo e campanha ficam pendentes
    }),
  )
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false, onchange: null,
  }))
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  cleanup()
  authClient.dispose()
  activeCampaignStore.stop()
  vi.unstubAllGlobals()
})

describe("rotas do app", () => {
  it("toda rota de routes.ts está nesta lista", () => {
    expect(Object.keys(SCREENS).sort()).toEqual([...names].sort())
  })

  it.each(names)("%s abre a própria tela, e não a 404", async (name) => {
    renderAt(ROUTES[name])
    const { shows } = SCREENS[name]

    if ("screen" in shows) expect((await screen.findByTestId("screen")).textContent).toBe(shows.screen)
    else expect(await screen.findByRole("heading", { level: 1, name: shows.heading })).toBeTruthy()
    expect(screen.queryByRole("heading", { name: NOT_FOUND })).toBeNull()
  })

  it.each(names)("%s: o tema de campanha vale só se a rota for pública", (name) => {
    expect(isCampaignThemeRoute(ROUTES[name])).toBe(SCREENS[name].themed)
    expect(isCampaignThemeRoute(`${ROUTES[name].replace(/\/$/, "")}/`)).toBe(SCREENS[name].themed)
  })

  it.each(ERROR_ROUTE_CODES)("/erro/%s mostra uma tela de erro, e não a 404", (code) => {
    renderAt(`/erro/${code}`)

    expect(screen.getByRole("heading", { level: 1 }).textContent).not.toBe(NOT_FOUND)
    expect(isCampaignThemeRoute(`/erro/${code}`)).toBe(false)
  })

  it("um endereço que não existe mostra a 404", () => {
    renderAt("/admin/nao-existe")

    expect(screen.getByRole("heading", { name: NOT_FOUND })).toBeTruthy()
  })
})

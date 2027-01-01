// @vitest-environment jsdom
/** Busca do cabeçalho e do celular: atalhos, sugestões, teclado e o caminho quando nada é encontrado. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter, Routes, useLocation } from "react-router-dom"

vi.mock("@/lib/campaign/useActiveCampaign", () => ({
  useActiveCampaign: () => ({ status: "ready", campaign: null }),
  usePreviewState: () => ({ id: null }),
  activeCampaignStore: { refresh: () => {} },
}))
const { storeRoutes } = await import("./storeRoutes")

const product = (name: string, brand: string, extra: object = {}) => ({
  id: name, name, brand, description: "d", price: 1200, image: "/x.png", category: "MASCULINO", size: "100", inStock: true, olfactiveFamily: "FLORAL", ...extra,
})
const CATALOG = [
  ...["Asad", "Badee", "Fakhar", "Khamrah", "Najma", "Yara"].map((name) => product(name, "Lattafa")),
  product("Brisa", "Nautica", { bodySplash: true }),
  product("Voyage", "Nautica", { inStock: false }),
]

function Address() {
  const { pathname, search } = useLocation()
  return <output data-testid="endereco">{pathname + search}</output>
}
async function renderAt(path = "/perfumes", response: () => Promise<Response> = async () => Response.json({ content: CATALOG })) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.endsWith("/api/product") ? response() : new Response("", { status: 404 }))))
  render(<MemoryRouter initialEntries={[path]}><Routes>{storeRoutes}</Routes><Address /></MemoryRouter>)
  await act(async () => {})
}
const address = () => screen.getByTestId("endereco").textContent
const field = (root: HTMLElement = screen.getByRole("banner")) => within(root).getByRole("combobox", { name: "Buscar na loja" }) as HTMLInputElement
const type = (value: string, input = field()) => { fireEvent.focus(input); fireEvent.change(input, { target: { value } }) }
const press = (...keys: string[]) => keys.forEach((key) => fireEvent.keyDown(field(), { key }))
const options = () => screen.queryAllByRole("option").map((o) => o.textContent!.replace(/\u00a0/g, " "))
const activeOption = () => document.getElementById(field().getAttribute("aria-activedescendant") ?? "")?.textContent

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} })
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("busca no cabeçalho", () => {
  it("fechada até tocar; ao tocar, atalhos com as marcas que têm mais produtos", async () => {
    await renderAt()
    expect(options()).toEqual([])
    fireEvent.focus(field())
    expect(options()).toEqual(["Feminino", "Masculino", "Body Splash", "Lattafa", "Nautica"])
    fireEvent.click(screen.getByRole("option", { name: "Lattafa" }))
    expect([address(), field().value, options()]).toEqual(["/busca?q=Lattafa", "Lattafa", []])
  })

  it("ao digitar, até 5 produtos e o total; com correção, avisa", async () => {
    await renderAt()
    type("lataffa")
    expect(options()).toEqual(["AsadLattafaR$ 1.200,00", "BadeeLattafaR$ 1.200,00", "FakharLattafaR$ 1.200,00", "KhamrahLattafaR$ 1.200,00", "NajmaLattafaR$ 1.200,00", "Ver todos os resultados (6)"])
    expect(screen.getByText(/Mostrando resultados para/).textContent).toBe("Mostrando resultados para Lattafa")
    type("voyage")
    expect(options()[0]).toBe("VoyageNauticaEsgotado")
  })

  it("teclado: setas percorrem e dão a volta, Enter abre o marcado, Esc fecha", async () => {
    await renderAt()
    type("asad")
    press("ArrowDown")
    expect(activeOption()).toContain("Asad")
    press("ArrowDown", "ArrowDown")
    expect(activeOption()).toBeUndefined() // voltou ao campo
    press("ArrowUp")
    expect(activeOption()).toBe("Ver todos os resultados (1)")
    press("Escape")
    expect([options(), field().value]).toEqual([[], "asad"])
    press("ArrowDown", "Enter")
    expect([address(), field().value]).toEqual(["/produto/Asad", ""])
  })

  it("Enter sem nada marcado mostra todos os resultados", async () => {
    await renderAt()
    type(" bleu & cia ")
    fireEvent.submit(field().form!)
    expect([address(), options()]).toEqual(["/busca?q=bleu+%26+cia", []])
  })

  it("sair do campo fecha; tocar numa sugestão não tira o foco antes do clique", async () => {
    await renderAt()
    type("asad")
    expect(fireEvent.mouseDown(screen.getAllByRole("option")[0])).toBe(false)
    fireEvent.blur(field(), { relatedTarget: document.body })
    expect(options()).toEqual([])
  })

  it("sem resultado: WhatsApp, com o termo na mensagem", async () => {
    await renderAt()
    type("malbec")
    expect(screen.getByText("Não encontramos “malbec”")).toBeTruthy()
    const link = screen.getByRole("option", { name: "Perguntar no WhatsApp" })
    expect(decodeURIComponent(link.getAttribute("href")!)).toContain('Procurei por "malbec"')
    expect(link.getAttribute("target")).toBe("_blank")
  })

  it("com o catálogo ainda chegando, não diz que não encontrou", async () => {
    await renderAt("/perfumes", () => new Promise(() => {}))
    type("asad")
    expect([screen.queryByText(/Não encontramos/), options()]).toEqual([null, []])
    expect(screen.getByText("Buscando...")).toBeTruthy()
  })
})

describe("busca no celular", () => {
  it.each(["Buscar produtos", /^Buscar perfume/])("abre por cima da página com o foco no campo, e fecha ao escolher (%s)", async (name) => {
    await renderAt("/")
    fireEvent.click(screen.getByRole("button", { name }))
    const input = field(screen.getByRole("dialog"))
    expect(document.activeElement).toBe(input)
    expect(options()).toContain("Lattafa")
    type("yara", input)
    fireEvent.click(screen.getByRole("option", { name: /Yara/ }))
    expect([address(), screen.queryByRole("dialog")]).toEqual(["/produto/Yara", null])
  })

  it("fecha pelo botão, e Enter mostra os resultados", async () => {
    await renderAt("/")
    fireEvent.click(screen.getByRole("button", { name: "Buscar produtos" }))
    fireEvent.click(screen.getByRole("button", { name: "Fechar a busca" }))
    expect(screen.queryByRole("dialog")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Buscar produtos" }))
    const input = field(screen.getByRole("dialog"))
    type("yara", input)
    fireEvent.submit(input.form!)
    expect([address(), screen.queryByRole("dialog")]).toEqual(["/busca?q=yara", null])
  })
})

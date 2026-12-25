// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { authClient } from "@/lib/auth"
import { HttpError } from "@/lib/httpErrors"
import { InvalidCampaignDataError, parseCampaignPreview } from "./parse"
import {
  PREVIEW_REFRESH_MIN_INTERVAL_MS,
  PREVIEW_SESSION_KEY,
  createPreviewStore,
  previewPath,
  type FetchPreview,
  type PreviewAccess,
} from "./preview"
import type { StoreCampaign } from "./types"

const ID = "00000000-0000-4000-8000-0000000000c1"
const OTHER = "00000000-0000-4000-8000-0000000000c2"

const campaign: StoreCampaign = {
  id: ID,
  type: null,
  theme: null,
  content: { topBar: { text: "Prévia", link: null }, hero: null, promoImages: [], decorations: [] },
  collections: [],
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    data,
  }
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

function setup({
  search = `?previa=${ID}`,
  storage = memoryStorage(),
  access = "admin" as PreviewAccess,
  fetchPreview = vi.fn<FetchPreview>(async () => ({ ok: true, campaign })),
  now = (): number => 0,
} = {}) {
  const checkAccess = vi.fn(async () => access)
  const loadFetcher = vi.fn(async () => fetchPreview)
  const store = createPreviewStore({ storage, initialSearch: () => search, checkAccess, loadFetcher, now })
  const unsubscribe = store.subscribe(() => {})
  return { store, storage, checkAccess, loadFetcher, fetchPreview, unsubscribe }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("createPreviewStore", () => {
  it("sem ?previa= nem prévia na aba: desligada, sem conferir sessão", async () => {
    const { store, checkAccess } = setup({ search: "?colecao=ofertas" })
    await flush()

    expect(store.getState()).toMatchObject({ id: null, status: "off" })
    expect(checkAccess).not.toHaveBeenCalled()
  })

  it("admin: busca a prévia e guarda na aba, para continuar ao recarregar ou abrir uma coleção", async () => {
    const { store, storage, fetchPreview } = setup()
    expect(store.getState().status).toBe("loading")
    await flush()

    expect(store.getState()).toMatchObject({ id: ID, status: "ready", campaign })
    expect(fetchPreview).toHaveBeenCalledWith(ID, expect.any(AbortSignal))
    expect(storage.data.get(PREVIEW_SESSION_KEY)).toBe(ID)
  })

  it("sem ?previa= na URL, retoma a prévia que a aba já tinha; o link novo vence", async () => {
    const resumed = setup({ search: "?colecao=ofertas", storage: memoryStorage({ [PREVIEW_SESSION_KEY]: ID }) })
    await flush()
    expect(resumed.store.getState().id).toBe(ID)

    const replaced = setup({ search: `?previa=${OTHER}`, storage: memoryStorage({ [PREVIEW_SESSION_KEY]: ID }) })
    await flush()
    expect(replaced.store.getState().id).toBe(OTHER)
    expect(replaced.storage.data.get(PREVIEW_SESSION_KEY)).toBe(OTHER)
  })

  it("link quebrado: \"não encontrada\", sem conferir sessão e sem cair na prévia que a aba já tinha", async () => {
    const { store, storage, checkAccess } = setup({
      search: "?previa=00000000-0000-4000",
      storage: memoryStorage({ [PREVIEW_SESSION_KEY]: OTHER }),
    })
    await flush()

    expect(store.getState()).toMatchObject({ status: "not_found", campaign: null })
    expect(store.retry()).toBe(false)
    expect(checkAccess).not.toHaveBeenCalled()
    expect(storage.data.has(PREVIEW_SESSION_KEY)).toBe(false)
  })

  it("a URL muda sem recarregar (voltar do navegador, link interno): abre o ?previa= novo", async () => {
    const fetchPreview = vi.fn<FetchPreview>(async (id) => ({ ok: true, campaign: { ...campaign, id } }))
    const { store, storage } = setup({ fetchPreview })
    await flush()

    store.syncWithUrl("?colecao=ofertas") // sem o parâmetro: continua na mesma prévia
    store.syncWithUrl(`?previa=${ID}`) // a mesma: nada a fazer
    expect(fetchPreview).toHaveBeenCalledTimes(1)

    store.syncWithUrl(`?previa=${OTHER}`)
    await flush()
    expect(store.getState()).toMatchObject({ id: OTHER, status: "ready", campaign: { id: OTHER } })
    expect(storage.data.get(PREVIEW_SESSION_KEY)).toBe(OTHER)

    store.exit()
    store.syncWithUrl(`?previa=${ID}`) // voltar para a página da prévia depois de sair
    await flush()
    expect(store.getState()).toMatchObject({ id: ID, status: "ready" })
  })

  it.each([
    ["anonymous", "login"],
    ["forbidden", "forbidden"],
    ["error", "error"],
  ] as const)("sessão %s → %s, sem baixar o código do painel", async (access, status) => {
    const { store, loadFetcher } = setup({ access })
    await flush()

    expect(store.getState()).toMatchObject({ status, campaign: null })
    expect(loadFetcher).not.toHaveBeenCalled()
  })

  it.each([
    [new HttpError(404), "not_found"],
    [new HttpError(401), "login"],
    [new HttpError(403), "forbidden"],
    [new HttpError(503), "error"],
    [new TypeError("Failed to fetch"), "error"],
  ] as const)("falha na busca (%s) → %s", async (error, status) => {
    const { store } = setup({ fetchPreview: vi.fn<FetchPreview>(async () => { throw error }) })
    await flush()

    expect(store.getState()).toMatchObject({ status, campaign: null })
  })

  it("campanha que a loja recusaria: diz qual campo", async () => {
    const fetchPreview = vi.fn<FetchPreview>(async () => ({
      ok: false,
      error: new InvalidCampaignDataError("campaign.theme.dark.primary", "cor inválida"),
    }))
    const { store } = setup({ fetchPreview })
    await flush()

    expect(store.getState()).toMatchObject({ status: "invalid", invalidField: "campaign.theme.dark.primary" })
  })

  it("tentar de novo depois de uma falha", async () => {
    const fetchPreview = vi
      .fn<FetchPreview>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ ok: true, campaign })
    const { store } = setup({ fetchPreview })
    await flush()
    expect(store.getState().status).toBe("error")

    expect(store.retry()).toBe(true)
    expect(store.retry()).toBe(false) // já buscando: não começa outra
    await flush()

    expect(store.getState().status).toBe("ready")
  })

  it("montar de novo (StrictMode, troca de página) não repete a busca", async () => {
    const { store, fetchPreview, unsubscribe } = setup()
    unsubscribe()
    store.subscribe(() => {})
    await flush()

    expect(fetchPreview).toHaveBeenCalledTimes(1)
  })

  it("voltar para a aba busca de novo; uma falha passageira mantém a prévia na tela", async () => {
    let clock = 0
    const fetchPreview = vi.fn<FetchPreview>().mockResolvedValueOnce({ ok: true, campaign })
    const { store } = setup({ fetchPreview, now: () => clock })
    await flush()

    const updated = { ...campaign, content: { ...campaign.content, topBar: { text: "Editada", link: null } } }
    fetchPreview.mockResolvedValueOnce({ ok: true, campaign: updated })
    clock += PREVIEW_REFRESH_MIN_INTERVAL_MS
    document.dispatchEvent(new Event("visibilitychange"))
    await flush()
    expect(store.getState().campaign).toEqual(updated)

    fetchPreview.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    clock += PREVIEW_REFRESH_MIN_INTERVAL_MS
    document.dispatchEvent(new Event("visibilitychange"))
    await flush()
    expect(store.getState()).toMatchObject({ status: "ready", campaign: updated })

    // Troca rápida de aba não busca de novo
    document.dispatchEvent(new Event("visibilitychange"))
    await flush()
    expect(fetchPreview).toHaveBeenCalledTimes(3)
  })

  it("sair: desliga, limpa a aba e ignora uma busca que ainda estava em andamento", async () => {
    let resolve: (value: Awaited<ReturnType<FetchPreview>>) => void = () => {}
    const fetchPreview = vi.fn<FetchPreview>(() => new Promise((r) => { resolve = r }))
    const { store, storage } = setup({ fetchPreview })
    await flush()

    store.exit()
    resolve({ ok: true, campaign })
    await flush()

    expect(store.getState()).toMatchObject({ id: null, status: "off", campaign: null })
    expect(storage.data.has(PREVIEW_SESSION_KEY)).toBe(false)
  })

  it("sessionStorage bloqueado: a prévia ainda abre pelo link", async () => {
    const blocked = {
      getItem: () => { throw new Error("bloqueado") },
      setItem: () => { throw new Error("bloqueado") },
      removeItem: () => { throw new Error("bloqueado") },
    }
    const { store } = setup({ storage: blocked as never })
    await flush()

    expect(store.getState().status).toBe("ready")
    expect(() => store.exit()).not.toThrow()
  })

  it.each([
    ["administrador", { kind: "ok", profile: { role: "ADMIN" } }, "ready"],
    ["usuário comum", { kind: "ok", profile: { role: "USER" } }, "forbidden"],
    ["sem sessão", { kind: "anonymous" }, "login"],
    ["recusado pela API", { kind: "forbidden" }, "forbidden"],
    ["API fora do ar", { kind: "error", httpStatus: 503 }, "error"],
  ])("com a conferência de sessão da loja: %s → %s", async (_, session, status) => {
    vi.spyOn(authClient, "restoreSession").mockResolvedValue(session as never)
    const fetchPreview = vi.fn<FetchPreview>(async () => ({ ok: true, campaign }))
    const store = createPreviewStore({
      storage: memoryStorage(),
      initialSearch: () => `?previa=${ID}`,
      loadFetcher: async () => fetchPreview,
    })
    store.subscribe(() => {})
    await flush()

    expect(store.getState().status).toBe(status)
    // sem confirmar o administrador, a prévia nem é pedida
    expect(fetchPreview).toHaveBeenCalledTimes(status === "ready" ? 1 : 0)
  })

  it("quando só acessar o sessionStorage já lança erro, a prévia ainda abre pelo link", async () => {
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new DOMException("bloqueado", "SecurityError")
    })
    const store = createPreviewStore({
      initialSearch: () => `?previa=${ID}`,
      checkAccess: async () => "admin",
      loadFetcher: async () => async () => ({ ok: true, campaign }),
    })
    store.subscribe(() => {})
    await flush()

    expect(store.getState().status).toBe("ready")
  })

  it("link da prévia", () => {
    expect(previewPath(ID)).toBe(`/?previa=${ID}`)
  })
})

describe("parseCampaignPreview", () => {
  const body = (overrides: Record<string, unknown> = {}) => ({
    serverTime: "2026-11-28T12:00:00Z",
    nextChangeAt: null,
    campaign: {
      id: ID,
      type: "BLACK_FRIDAY",
      startsAt: null,
      endsAt: null,
      updatedAt: "2026-11-28T12:00:00Z",
      theme: null,
      content: null,
      collections: [{ title: "B", slug: "b", position: 1, productIds: [] }, { title: "A", slug: "a", position: 0, productIds: ["p1"] }],
      ...overrides,
    },
  })

  it("rascunho sem tipo, datas e tema: aceito, com conteúdo vazio e coleções em ordem", () => {
    const result = parseCampaignPreview(body({ type: null }))

    expect(result).toEqual({
      ok: true,
      campaign: {
        id: ID,
        type: null,
        theme: null,
        content: { topBar: null, hero: null, promoImages: [], decorations: [] },
        collections: [
          { title: "A", slug: "a", position: 0, productIds: ["p1"] },
          { title: "B", slug: "b", position: 1, productIds: [] },
        ],
        prices: [],
      },
    })
  })

  it.each([
    ["link perigoso", { content: { topBar: { text: "Oi", link: "javascript:alert(1)" } } }, "campaign.content.topBar.link"],
    ["imagem fora do Cloudinary", {
      content: { hero: { title: "T", imageDesktop: { url: "https://exemplo.com/a.jpg", alt: "a", width: null, height: null } } },
    }, "campaign.content.hero.imageDesktop.url"],
    ["tipo desconhecido", { type: "HALLOWEEN" }, "campaign.type"],
  ])("recusa o que a loja recusaria (%s) e diz o campo", (_, overrides, path) => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const result = parseCampaignPreview(body(overrides))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.path).toBe(path)
  })

  it("sem campanha na resposta: recusado", () => {
    expect(parseCampaignPreview({ serverTime: "x", campaign: null }).ok).toBe(false)
  })
})

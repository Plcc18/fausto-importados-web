/**
 * Prévia da campanha na loja real (T33): `/?previa=<id>`, só para admin (decisão T02).
 *
 * Este módulo é público, mas não sabe buscar a prévia: confere a sessão e só então baixa o chunk do painel
 * (`@/admin/campaigns/preview`), que faz a chamada administrativa. Assim nada do painel entra no bundle público.
 *
 * Enquanto a prévia está ligada, a loja mostra a campanha dela no lugar da que está no ar, e a busca pública fica
 * parada: o cache público (`store.ts`) nunca recebe a prévia. A prévia vale para a aba inteira (`sessionStorage`),
 * então continua ao abrir uma coleção ou recarregar a página, até o admin sair dela.
 */
import { authClient } from "@/lib/auth"
import { HttpError } from "@/lib/httpErrors"
import type { CampaignPreviewResult } from "./parse"
import type { StoreCampaign } from "./types"

export const PREVIEW_PARAM = "previa"
export const PREVIEW_SESSION_KEY = "fausto_campaign_preview_v1"
/** Voltar para a aba busca de novo (o admin pode ter salvo algo no painel), mas não a cada troca rápida de aba. */
export const PREVIEW_REFRESH_MIN_INTERVAL_MS = 5_000

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Link que o painel abre em nova aba. */
export const previewPath = (id: string) => `/?${PREVIEW_PARAM}=${encodeURIComponent(id)}`

export type PreviewStatus =
  | "off" // sem prévia: a loja mostra a campanha no ar
  | "loading"
  | "ready"
  | "login" // sem sessão: precisa entrar como admin
  | "forbidden" // logado, mas não é admin
  | "not_found" // campanha excluída ou link errado
  | "invalid" // a loja recusaria a campanha (no ar, ficaria com o tema padrão)
  | "error" // falha de rede ou do servidor

export interface PreviewState {
  /** `null` → sem prévia. */
  id: string | null
  status: PreviewStatus
  /** Só em `ready`. */
  campaign: StoreCampaign | null
  /** Só em `invalid`: o campo recusado (ex.: `campaign.content.hero.imageDesktop.url`). */
  invalidField: string | null
}

export type PreviewAccess = "admin" | "anonymous" | "forbidden" | "error"
export type FetchPreview = (id: string, signal: AbortSignal) => Promise<CampaignPreviewResult>

export interface PreviewStoreOptions {
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
  /** O `location.search` de quando a página abriu. */
  initialSearch?: () => string
  checkAccess?: () => Promise<PreviewAccess>
  loadFetcher?: () => Promise<FetchPreview>
  now?: () => number
}

const OFF: PreviewState = { id: null, status: "off", campaign: null, invalidField: null }

function sessionStore(): PreviewStoreOptions["storage"] {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage
  } catch {
    return null
  }
}

/** Mesmo critério do `RequireAdmin`: o papel vem de `/auth/me`, depois de recuperar a sessão pelo cookie. */
async function checkAdminSession(): Promise<PreviewAccess> {
  const result = await authClient.restoreSession()
  if (result.kind === "ok") return result.profile.role === "ADMIN" ? "admin" : "forbidden"
  if (result.kind === "anonymous" || result.kind === "forbidden") return result.kind
  return "error"
}

const loadAdminFetcher = (): Promise<FetchPreview> =>
  import("@/admin/campaigns/preview").then((m) => m.fetchCampaignPreview)

function statusFromError(error: unknown): PreviewStatus {
  if (error instanceof HttpError) {
    if (error.status === 404) return "not_found"
    if (error.status === 401) return "login"
    if (error.status === 403) return "forbidden"
  }
  return "error"
}

export function createPreviewStore({
  storage = sessionStore(),
  initialSearch = () => (typeof window === "undefined" ? "" : window.location.search),
  checkAccess = checkAdminSession,
  loadFetcher = loadAdminFetcher,
  now = Date.now,
}: PreviewStoreOptions = {}) {
  let state = OFF
  let initialized = false
  const listeners = new Set<() => void>()
  let run = 0
  let inFlight = false
  let controller: AbortController | null = null
  let lastLoadAt = Number.NEGATIVE_INFINITY

  const set = (next: PreviewState) => {
    state = next
    for (const listener of listeners) listener()
  }

  const remember = (id: string | null) => {
    try {
      if (id) storage?.setItem(PREVIEW_SESSION_KEY, id)
      else storage?.removeItem(PREVIEW_SESSION_KEY)
    } catch {
      // sessionStorage bloqueado: a prévia ainda funciona pelo link, só não sobrevive a um recarregamento
    }
  }

  /**
   * Estado para um `?previa=` da URL. Um link quebrado nunca cai na prévia que a aba já tinha (o admin acharia que
   * está vendo outra campanha): vira "não encontrada", com o botão de sair.
   */
  function fromLink(value: string): PreviewState {
    if (!UUID.test(value)) {
      remember(null)
      return { id: value, status: "not_found", campaign: null, invalidField: null }
    }
    remember(value)
    return { id: value, status: "loading", campaign: null, invalidField: null }
  }

  /** O link `?previa=` vence; sem ele, a prévia que esta aba já tinha. */
  function init() {
    if (initialized) return
    initialized = true
    const fromUrl = new URLSearchParams(initialSearch()).get(PREVIEW_PARAM)
    if (fromUrl !== null) {
      state = fromLink(fromUrl)
      return
    }
    let saved: string | null = null
    try {
      saved = storage?.getItem(PREVIEW_SESSION_KEY) ?? null
    } catch {
      // sem acesso: sem prévia guardada
    }
    if (saved !== null && UUID.test(saved)) state = { id: saved, status: "loading", campaign: null, invalidField: null }
  }

  /** `quiet`: atualização ao voltar para a aba; uma falha passageira mantém o que já está na tela. */
  async function load(id: string, quiet = false) {
    const current = ++run
    inFlight = true
    lastLoadAt = now()
    controller?.abort()
    const ownController = new AbortController()
    controller = ownController
    if (!quiet) set({ id, status: "loading", campaign: null, invalidField: null })

    const finish = (next: PreviewState) => {
      if (current !== run) return
      inFlight = false
      set(next)
    }

    try {
      const access = await checkAccess()
      if (current !== run) return
      if (access !== "admin") {
        if (quiet && access === "error") return finish(state)
        return finish({ id, status: access === "anonymous" ? "login" : access, campaign: null, invalidField: null })
      }
      const fetchPreview = await loadFetcher()
      const result = await fetchPreview(id, ownController.signal)
      if (result.ok) finish({ id, status: "ready", campaign: result.campaign, invalidField: null })
      else finish({ id, status: "invalid", campaign: null, invalidField: result.error.path })
    } catch (error) {
      if (current !== run) return
      const status = statusFromError(error)
      if (quiet && status === "error") return finish(state)
      finish({ id, status, campaign: null, invalidField: null })
    }
  }

  const onVisibility = () => {
    if (document.visibilityState !== "visible" || !state.id || inFlight) return
    if (now() - lastLoadAt < PREVIEW_REFRESH_MIN_INTERVAL_MS) return
    void load(state.id, state.status === "ready")
  }

  function start() {
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility)
    // Carrega uma vez; montar e desmontar de novo (StrictMode, troca de página) não repete a busca
    if (state.id && state.status === "loading" && !inFlight) void load(state.id)
  }

  function pause() {
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility)
  }

  return {
    getState(): PreviewState {
      init()
      return state
    },

    subscribe(listener: () => void): () => void {
      init()
      listeners.add(listener)
      if (listeners.size === 1) start()
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) pause()
      }
    },

    /** Busca de novo. `false` se não havia o que buscar ou uma busca já estava em andamento. */
    retry(): boolean {
      if (!state.id || inFlight || !UUID.test(state.id)) return false
      void load(state.id)
      return true
    },

    /**
     * A URL mudou sem recarregar (voltar do navegador, link interno): um `?previa=` diferente do atual abre essa
     * prévia. Sem o parâmetro, nada muda: a prévia continua ao abrir uma coleção.
     */
    syncWithUrl(search: string) {
      init()
      const fromUrl = new URLSearchParams(search).get(PREVIEW_PARAM)
      if (fromUrl === null || fromUrl === state.id) return
      run++
      inFlight = false
      controller?.abort()
      const next = fromLink(fromUrl)
      set(next)
      if (next.status === "loading" && listeners.size > 0) void load(fromUrl)
    },

    /** Sai da prévia: a loja volta a mostrar a campanha no ar. */
    exit() {
      run++
      inFlight = false
      controller?.abort()
      controller = null
      remember(null)
      set(OFF)
    },
  }
}

export type PreviewStore = ReturnType<typeof createPreviewStore>

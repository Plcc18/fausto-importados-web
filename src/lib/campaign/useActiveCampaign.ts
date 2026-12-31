import { useSyncExternalStore } from "react"
import { createCampaignStore, type CampaignStatus } from "./store"
import { createPreviewStore, type PreviewState } from "./preview"
import type { StoreCampaign } from "./types"

/** Uma instância para a aplicação inteira: todos os componentes compartilham a mesma busca e a mesma resposta. */
export const activeCampaignStore = createCampaignStore()

/** A prévia da aba (T33). Ligada, substitui a campanha no ar e deixa a busca pública parada. */
export const campaignPreviewStore = createPreviewStore()

/** O que a loja exibe: a campanha no ar ou, na prévia, a campanha em edição. */
export interface ActiveCampaignView {
  status: CampaignStatus
  campaign: StoreCampaign | null
}

const SERVER_STATE: ActiveCampaignView = { status: "loading", campaign: null }
const noSubscription = () => () => {}
const getServerState = () => SERVER_STATE

const previewViews = new WeakMap<PreviewState, ActiveCampaignView>()
/** Mesma referência para o mesmo estado da prévia (o `useSyncExternalStore` exige um valor estável). */
function previewView(preview: PreviewState): ActiveCampaignView {
  let view = previewViews.get(preview)
  if (!view) {
    // Prévia que não abriu (sem permissão, erro...) mostra a loja sem campanha, nunca a que está no ar
    view = { status: preview.status === "loading" ? "loading" : "ready", campaign: preview.campaign }
    previewViews.set(preview, view)
  }
  return view
}

export function usePreviewState(): PreviewState {
  return useSyncExternalStore(campaignPreviewStore.subscribe, campaignPreviewStore.getState, campaignPreviewStore.getState)
}

/**
 * A campanha a exibir e o status do carregamento. `campaign: null` → tema padrão.
 * O primeiro componente que usar o hook inicia a busca; os demais só leem o resultado. Na prévia, ninguém assina a
 * campanha pública: ela não é buscada nem gravada no cache.
 */
export function useActiveCampaign(): ActiveCampaignView {
  const preview = usePreviewState()
  const previewing = preview.id !== null
  const active = useSyncExternalStore(
    previewing ? noSubscription : activeCampaignStore.subscribe,
    previewing ? getServerState : activeCampaignStore.getState,
    getServerState,
  )
  return previewing ? previewView(preview) : active
}

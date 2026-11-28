import { useEffect, useEffectEvent, useState } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import { CampaignEditor } from "@/admin/campaigns/CampaignEditor"
import { CampaignListView } from "@/admin/campaigns/CampaignListView"
import { CampaignHistory } from "@/admin/campaigns/history/CampaignHistory"
import { useListState } from "@/admin/campaigns/useListState"
import { ROUTES } from "@/routes"

/** Qual formulário o endereço pede: `?nova`, `?editar=<id>` ou, sem nenhum dos dois, a lista (`null`). */
type Target = { id: string | null } | null

const HISTORY_PREFIX = "historico:"

/** A tela pedida: `?nova`, `?editar=<id>`, `?historico=<id>` (T34) ou a lista. */
const targetKey = (params: URLSearchParams) =>
  params.has("nova")
    ? "nova"
    : params.get("editar")
      ? `editar:${params.get("editar")}`
      : params.get("historico")
        ? `${HISTORY_PREFIX}${params.get("historico")}`
        : "lista"

const targetFrom = (key: string): Target =>
  key === "lista" ? null : { id: key === "nova" ? null : key.slice("editar:".length) }

/**
 * Área de campanhas sazonais do painel. Só abre para administradores (`RequireAdmin`, em `App.tsx`).
 *
 * A lista e o formulário ficam na mesma rota, separados pela query string: o botão voltar do navegador funciona e,
 * como esta tela continua montada, dá para perguntar antes de descartar alterações não salvas e segurar a saída
 * enquanto um salvamento não termina.
 */
export function Campaigns() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const requested = targetKey(params)
  const list = useListState()

  /** A tela aberta. `alias` = endereço que o rascunho novo ganhou ao ser criado: é o mesmo formulário. */
  const [open, setOpen] = useState<{ key: string; alias?: string; serial: number }>({ key: requested, serial: 0 })
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const elsewhere = requested !== open.key && requested !== open.alias
  // Mudou o endereço sem nada a perder: troca de tela (ajuste durante a renderização)
  if (elsewhere && !dirty && !busy) setOpen({ key: requested, serial: open.serial + 1 })

  const fromList = (location.state as { fromList?: boolean } | null)?.fromList === true
  const show = (query: Record<string, string>) => setParams(query, { state: { fromList: true } })

  const close = () => {
    if (fromList) navigate(-1)
    else setParams({}, { replace: true })
  }

  const editorUrl = (): Record<string, string> => {
    const current = targetFrom(open.alias ?? open.key)
    return current?.id ? { editar: current.id } : { nova: "" }
  }

  // Voltar no meio de um salvamento: não há o que descartar (o pedido já saiu), então a pessoa volta ao formulário
  const holdBack = elsewhere && busy
  const stayWhileBusy = useEffectEvent(() => {
    show(editorUrl())
    toast.info("Aguarde o salvamento terminar para sair.")
  })
  useEffect(() => {
    if (holdBack) stayWhileBusy()
  }, [holdBack])

  if (open.key.startsWith(HISTORY_PREFIX)) {
    const id = open.key.slice(HISTORY_PREFIX.length)
    return <CampaignHistory key={id} id={id} onBack={close} onOpenHistory={(source) => show({ historico: source })} />
  }

  const target = targetFrom(open.key)
  if (!target) {
    return (
      <CampaignListView
        list={list}
        onBack={() => navigate(ROUTES.admin)}
        onCreate={() => show({ nova: "" })}
        onEdit={(id) => show({ editar: id })}
        onHistory={(id) => show({ historico: id })}
      />
    )
  }

  return (
    <CampaignEditor
      key={open.serial}
      initialId={target.id}
      leaving={elsewhere && dirty && !busy}
      onStay={() => show(editorUrl())}
      onDiscard={() => setDirty(false)}
      onDirtyChange={setDirty}
      onBusyChange={setBusy}
      onCreated={(id) => {
        setOpen((current) => ({ ...current, alias: `editar:${id}` }))
        setParams({ editar: id }, { replace: true, state: location.state })
      }}
      onClose={close}
      onHistory={(id) => show({ historico: id })}
    />
  )
}

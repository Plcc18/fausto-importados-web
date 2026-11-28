import { useEffect, useRef } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Eye } from "lucide-react"
import { Button } from "@/Shadcn-Components/ui/button"
import { ROUTES } from "@/routes"
import { useAuthProfile } from "@/lib/auth"
import { isCampaignThemeRoute } from "@/lib/campaign/theme"
import { PREVIEW_PARAM, previewPath, type PreviewState } from "@/lib/campaign/preview"
import { campaignPreviewStore, usePreviewState } from "@/lib/campaign/useActiveCampaign"

function message(preview: PreviewState): string {
  switch (preview.status) {
    case "loading":
      return "Carregando a prévia..."
    case "ready":
      return "Modo prévia: só você vê esta versão. Os visitantes continuam vendo a loja atual."
    case "login":
      return "A prévia é só para administradores. Entre com a sua conta para ver a campanha."
    case "forbidden":
      return "Esta conta não tem acesso à prévia das campanhas."
    case "not_found":
      return "Campanha não encontrada. Ela pode ter sido excluída."
    case "invalid":
      return `A loja recusaria esta campanha (campo ${preview.invalidField}): no ar, ela apareceria com o visual padrão. Corrija no painel.`
    default:
      return "Não foi possível carregar a prévia."
  }
}

/**
 * Aviso de "modo prévia" (T33), preso ao pé da tela nas páginas públicas enquanto a aba está em prévia.
 * Fica no fim da página e gruda no rodapé ao rolar (`sticky`), então nunca cobre o fim do conteúdo.
 */
export function CampaignPreviewBar() {
  const preview = usePreviewState()
  const { pathname, search } = useLocation()
  // Voltar do navegador ou um link interno para outro `?previa=`
  useEffect(() => campaignPreviewStore.syncWithUrl(search), [search])
  // Fora da prévia não monta nada: o visitante comum não toca na sessão
  if (preview.id === null || !isCampaignThemeRoute(pathname)) return null
  return <PreviewBar preview={preview} id={preview.id} />
}

function PreviewBar({ preview, id }: { preview: PreviewState; id: string }) {
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()

  // Voltou do "Entrar" (navegação sem recarregar) já como admin: busca a prévia de novo
  // (uma vez por sessão: se a API ainda recusar, a mensagem fica, sem repetir a busca sem parar)
  const profile = useAuthProfile()
  const retriedFor = useRef<object | null>(null)
  const needsAccess = preview.status === "login" || preview.status === "forbidden"
  useEffect(() => {
    if (!needsAccess || profile?.role !== "ADMIN" || retriedFor.current === profile) return
    // Só conta como tentativa se a busca começou mesmo (outra já em andamento não gasta a vez)
    if (campaignPreviewStore.retry()) retriedFor.current = profile
  }, [needsAccess, profile])

  const exit = () => {
    campaignPreviewStore.exit()
    const params = new URLSearchParams(search)
    params.delete(PREVIEW_PARAM)
    const rest = params.toString()
    navigate({ pathname, search: rest ? `?${rest}` : "", hash }, { replace: true })
  }

  return (
    <aside
      aria-label="Modo prévia"
      className="sticky bottom-0 z-50 border-t border-border bg-popover/95 text-popover-foreground shadow-lg backdrop-blur print:hidden"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="flex min-w-0 items-start gap-2 text-sm">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 break-words">{message(preview)}</span>
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          {preview.status === "login" && (
            <Button asChild size="sm">
              <Link to={`${ROUTES.login}?next=${encodeURIComponent(previewPath(id))}`}>Entrar</Link>
            </Button>
          )}
          {preview.status === "error" && (
            <Button type="button" size="sm" onClick={() => campaignPreviewStore.retry()}>
              Tentar de novo
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={exit}>
            Sair da prévia
          </Button>
        </div>
      </div>
    </aside>
  )
}

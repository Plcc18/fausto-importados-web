import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/Shadcn-Components/ui/badge"
import { Button } from "@/Shadcn-Components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Shadcn-Components/ui/dialog"
import { errorScreenCode } from "@/admin/campaigns/api"
import { CampaignsHeader } from "@/admin/campaigns/CampaignsHeader"
import { useProductCatalog } from "@/admin/campaigns/collections/useProductCatalog"
import { useReturnFocus } from "@/admin/campaigns/useReturnFocus"
import {
  MAX_LAUNCHES, NO_CONNECTION, createLaunch, deleteLaunch, listLaunches, readProblem, updateLaunch,
  type LaunchDetail, type LaunchInput,
} from "@/admin/launches/api"
import { LaunchEditor } from "@/admin/launches/LaunchEditor"
import { ErrorView } from "@/component/errors/ErrorView"
import type { ErrorCode } from "@/lib/httpErrors"
import { useIdempotencyKeys } from "@/lib/idempotency"
import { notify } from "@/lib/notice"
import { ROUTES } from "@/routes"

type List = { status: "loading" } | { status: "error"; code: ErrorCode } | { status: "ready"; launches: LaunchDetail[] }
/** `launch: null` = nova. */
type Editing = { launch: LaunchDetail | null; initial: LaunchInput }

const count = (n: number) => (n === 1 ? "1 produto" : `${n} produtos`)

/** Novidades da loja (`/admin/novidades`). Com `?produto=<id>`, vindo da lista de produtos, pergunta onde colocá-lo. */
export function Launches() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState<List>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState<LaunchDetail | null>(null)
  const dialogFocus = useReturnFocus()
  const idempotency = useIdempotencyKeys()
  const { catalog, retry } = useProductCatalog(true)
  const reload = () => setAttempt((n) => n + 1)

  useEffect(() => {
    const controller = new AbortController()
    listLaunches(controller.signal).then(
      (launches) => { if (!controller.signal.aborted) setList({ status: "ready", launches }) },
      (error: unknown) => { if (!controller.signal.aborted) setList({ status: "error", code: errorScreenCode(error) }) },
    )
    return () => controller.abort()
  }, [attempt])

  const products = catalog.status === "ready" ? catalog.products : []
  const launches = list.status === "ready" ? list.launches : []
  const productId = params.get("produto")
  const marking = products.find((p) => p.id === productId) ?? null
  const full = launches.length >= MAX_LAUNCHES

  const edit = (launch: LaunchDetail | null, extra: string[] = []) => {
    setErrors({})
    setEditing({
      launch,
      initial: {
        title: launch?.title ?? "",
        active: launch?.active ?? true,
        productIds: [...(launch?.productIds ?? []), ...extra],
      },
    })
  }

  /** @returns se deu certo */
  const send = async (request: () => Promise<Response>, done: string): Promise<boolean> => {
    if (saving) return false
    setSaving(true)
    try {
      const res = await request()
      if (res.ok) {
        toast.success(done)
        reload()
        return true
      }
      const problem = await readProblem(res)
      setErrors(problem.fields)
      notify({ icon: "error", title: problem.message })
      if (problem.stale) {
        setEditing(null)
        reload()
      }
    } catch {
      notify({ icon: "error", title: NO_CONNECTION })
    } finally {
      setSaving(false)
    }
    return false
  }

  const save = async (input: LaunchInput) => {
    const launch = editing?.launch
    const body = JSON.stringify(input)
    const ok = await send(
      () => (launch ? updateLaunch(launch, input) : createLaunch(body, idempotency.keyFor(body))),
      launch ? "Novidade salva." : "Novidade criada.",
    )
    if (!ok) return
    idempotency.reset()
    setEditing(null)
    setParams({}, { replace: true })
  }

  const remove = async () => {
    if (!removing) return
    await send(() => deleteLaunch(removing), "Novidade excluída.")
    setRemoving(null)
  }

  const failure = list.status === "error" ? list.code : catalog.status === "error" ? catalog.code : null
  const loading = list.status === "loading" || catalog.status === "loading"

  return (
    <div className="min-h-screen bg-background">
      <CampaignsHeader
        title="Novidades"
        subtitle="Seções da página inicial, abaixo dos mais vendidos"
        backLabel={editing ? "Voltar às novidades" : "Voltar ao painel"}
        backDisabled={saving}
        onBack={() => (editing ? setEditing(null) : navigate(ROUTES.admin))}
      >
        {!editing && !failure && !loading && (
          <Button size="sm" disabled={full} onClick={() => edit(null, marking ? [marking.id] : [])}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova
          </Button>
        )}
      </CampaignsHeader>

      <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        {failure ? (
          <ErrorView code={failure} layout="embedded" onRetry={() => {
            if (list.status === "error") { setList({ status: "loading" }); reload() }
            if (catalog.status === "error") retry()
          }} />
        ) : loading ? (
          <p role="status" className="py-10 text-center text-sm text-muted-foreground">Carregando novidades...</p>
        ) : editing ? (
          <LaunchEditor
            initial={editing.initial}
            products={products}
            errors={errors}
            saving={saving}
            onSave={(input) => void save(input)}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <>
            {marking && (
              <p role="status" className="rounded-lg border border-border bg-muted/50 p-3 text-sm">
                Escolha em qual novidade colocar <strong>{marking.name}</strong>, ou crie uma nova. Só vale depois de salvar.
              </p>
            )}
            {full && <p className="text-sm text-muted-foreground">A loja leva até {MAX_LAUNCHES} novidades. Exclua uma antiga para criar outra.</p>}
            {launches.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Nenhuma novidade ainda. Crie uma com o nome que quiser e escolha os produtos dela.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {launches.map((launch) => {
                  const has = !!marking && launch.productIds.includes(marking.id)
                  return (
                    <li key={launch.id} data-testid={`launch-${launch.id}`} className="flex flex-wrap items-center gap-3 p-4">
                      <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                        <h2 className="break-words font-medium">{launch.title}</h2>
                        <p className="text-sm text-muted-foreground">{count(launch.productIds.length)}</p>
                      </div>
                      <Badge className="mr-auto sm:mr-0" variant={launch.active ? "default" : "outline"}>{launch.active ? "Na loja" : "Desligada"}</Badge>
                      {marking && (
                        <Button size="sm" variant="outline" disabled={has} onClick={() => edit(launch, [marking.id])}>
                          {has ? "Já está nela" : "Adicionar aqui"}
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" aria-label={`Editar ${launch.title}`} title="Editar" onClick={() => edit(launch)}>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Excluir ${launch.title}`} title="Excluir" onClick={() => setRemoving(launch)}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </main>

      <Dialog open={!!removing} onOpenChange={(open) => { if (!open && !saving) setRemoving(null) }}>
        <DialogContent className="max-w-sm" {...dialogFocus}>
          <DialogHeader>
            <DialogTitle>Excluir novidade?</DialogTitle>
            <DialogDescription>
              “{removing?.title}” sai da loja. Os produtos continuam cadastrados. Para só esconder, edite e desmarque “Mostrar na loja”.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setRemoving(null)}>Cancelar</Button>
            <Button variant="destructive" disabled={saving} onClick={() => void remove()}>Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

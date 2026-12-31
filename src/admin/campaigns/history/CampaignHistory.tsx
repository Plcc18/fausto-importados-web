import { useEffect, useState } from "react"
import { History } from "lucide-react"
import { Button } from "@/Shadcn-Components/ui/button"
import { Card, CardContent } from "@/Shadcn-Components/ui/card"
import { ErrorView } from "@/component/errors/ErrorView"
import { HttpError, type ErrorCode } from "@/lib/httpErrors"
import { errorScreenCode } from "@/admin/campaigns/api"
import { CampaignsHeader } from "@/admin/campaigns/CampaignsHeader"
import { formatDateTime } from "@/admin/campaigns/dates"
import { getCampaignHistory } from "@/admin/campaigns/history/historyApi"
import {
  changeCount,
  toHistoryItem,
  type FieldChange,
  type HistoryItem,
  type HistoryValue,
} from "@/admin/campaigns/history/historyFormat"

/** Acima disto, mesmo uma edição comum começa recolhida (ex.: trocar um tema inteiro). */
const OPEN_LIMIT = 10

type Load =
  | { status: "loading" }
  | { status: "error"; code: ErrorCode | "not_found" }
  | { status: "ready"; items: HistoryItem[]; nextPage: number | null; more: "idle" | "loading" | "error" }

/** Linha do tempo de uma campanha (T34): quem fez o quê, quando e o que mudou. */
export function CampaignHistory({
  id,
  onBack,
  onOpenHistory,
}: {
  id: string
  onBack: () => void
  /** Abre o histórico de outra campanha (a original de uma cópia). */
  onOpenHistory: (id: string) => void
}) {
  const [attempt, setAttempt] = useState(0)
  // Resultado da consulta identificada por `key`; de outra consulta (nova tentativa) → carregando
  const key = `${id}|${attempt}`
  const [result, setResult] = useState<{ key: string; load: Load } | null>(null)
  const load: Load = result?.key === key ? result.load : { status: "loading" }
  const update = (change: (current: Load) => Load) =>
    setResult((current) => (current?.key === key ? { key, load: change(current.load) } : current))

  useEffect(() => {
    const controller = new AbortController()
    const requestKey = `${id}|${attempt}`
    getCampaignHistory(id, 0, controller.signal).then(
      ({ entries, hasMore }) =>
        setResult({
          key: requestKey,
          load: { status: "ready", items: entries.map(toHistoryItem), nextPage: hasMore ? 1 : null, more: "idle" },
        }),
      (error: unknown) => {
        if (controller.signal.aborted) return
        const notFound = error instanceof HttpError && error.status === 404
        setResult({ key: requestKey, load: { status: "error", code: notFound ? "not_found" : errorScreenCode(error) } })
      },
    )
    return () => controller.abort()
  }, [id, attempt])

  const loadMore = async () => {
    if (load.status !== "ready" || load.nextPage === null || load.more === "loading") return
    const page = load.nextPage
    update((current) => (current.status === "ready" ? { ...current, more: "loading" } : current))
    try {
      const { entries, hasMore } = await getCampaignHistory(id, page)
      update((current) => {
        if (current.status !== "ready") return current
        // Um registro novo no meio do caminho empurra os antigos: não repete o que já está na tela
        const seen = new Set(current.items.map((item) => item.id))
        const fresh = entries.filter((entry) => !seen.has(entry.id)).map(toHistoryItem)
        return { status: "ready", items: [...current.items, ...fresh], nextPage: hasMore ? page + 1 : null, more: "idle" }
      })
    } catch {
      update((current) => (current.status === "ready" ? { ...current, more: "error" } : current))
    }
  }

  const name = load.status === "ready" ? load.items.find((item) => item.details?.name)?.details?.name : null

  const content = () => {
    if (load.status === "loading") {
      return <p className="p-6 text-center text-sm text-muted-foreground" aria-busy="true">Carregando histórico...</p>
    }
    if (load.status === "error") {
      if (load.code === "not_found") {
        return <p className="p-6 text-center text-sm">Nenhum registro encontrado para esta campanha.</p>
      }
      return <ErrorView code={load.code} layout="embedded" onRetry={() => setAttempt((n) => n + 1)} />
    }
    if (load.items.length === 0) {
      return (
        <div className="p-6 text-center">
          <History className="mx-auto h-12 w-12 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 font-medium">Nenhuma alteração registrada ainda.</p>
        </div>
      )
    }
    return (
      <div className="p-4 sm:p-6">
        <ol className="space-y-6" aria-label="Alterações, da mais recente para a mais antiga">
          {load.items.map((item) => (
            <HistoryRow key={item.id} item={item} onOpenHistory={onOpenHistory} />
          ))}
        </ol>
        {load.nextPage !== null && (
          <div className="mt-6 flex flex-col items-center gap-2">
            {load.more === "error" && (
              <p role="alert" className="text-sm text-destructive">Não foi possível carregar mais registros.</p>
            )}
            <Button type="button" variant="outline" disabled={load.more === "loading"} onClick={() => void loadMore()}>
              {load.more === "loading" ? "Carregando..." : load.more === "error" ? "Tentar novamente" : "Carregar mais"}
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <CampaignsHeader title={name ? `Histórico: ${name}` : "Histórico da campanha"} backLabel="Voltar" onBack={onBack} />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Card className="overflow-hidden py-0">
          <CardContent className="p-0">{content()}</CardContent>
        </Card>
      </main>
    </div>
  )
}

function HistoryRow({ item, onOpenHistory }: { item: HistoryItem; onOpenHistory: (id: string) => void }) {
  const { details } = item
  const count = changeCount(details)
  const changes = details && count > 0 && (
    <ul className="mt-2 space-y-1.5 text-sm">
      {details.fields.map((change) => <ChangeRow key={change.path} change={change} bulk={item.bulk} />)}
      {details.collections.map((sentence, index) => <li key={`${index}:${sentence}`} className="break-words">{sentence}</li>)}
    </ul>
  )
  const collapsed = item.bulk || count > OPEN_LIMIT

  return (
    <li className="relative border-l-2 border-border pl-5">
      <span className="absolute top-1.5 -left-[7px] h-3 w-3 rounded-full bg-primary" aria-hidden="true" />
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-medium">{item.title}</h2>
        <time dateTime={item.occurredAt} className="text-sm text-muted-foreground">{formatDateTime(item.occurredAt)}</time>
      </div>
      <p className="break-words text-xs text-muted-foreground">{item.actorEmail ? `por ${item.actorEmail}` : "Autor não registrado"}</p>
      {details?.sourceId && (
        <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={() => onOpenHistory(details.sourceId!)}>
          Ver o histórico da campanha original
        </Button>
      )}
      {changes && (collapsed ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-accent-foreground underline underline-offset-4">
            {count === 1 ? "Ver 1 campo" : `Ver ${count} campos`}
          </summary>
          {changes}
        </details>
      ) : changes)}
      {details?.truncated && (
        <p className="mt-2 text-xs text-muted-foreground">Valores muito longos foram resumidos neste registro.</p>
      )}
    </li>
  )
}

/** `bulk` (criação, cópia, exclusão): um dos lados é sempre vazio, então só o valor que importa aparece. */
function ChangeRow({ change, bulk }: { change: FieldChange; bulk: boolean }) {
  const only = bulk && change.from.kind === "empty" ? change.to : bulk && change.to.kind === "empty" ? change.from : null
  return (
    <li className="break-words">
      <span className="font-medium">{change.label}:</span>{" "}
      {change.summary ?? (only ? <Value value={only} /> : (
        <>
          <Value value={change.from} /> <span aria-label="para">→</span> <Value value={change.to} />
        </>
      ))}
    </li>
  )
}

function Value({ value }: { value: HistoryValue }) {
  switch (value.kind) {
    case "empty":
      return <span className="italic text-muted-foreground">vazio</span>
    case "omitted":
      return <span className="italic text-muted-foreground">(longo demais, omitido)</span>
    case "color":
      return (
        <span className="inline-flex items-center gap-1 align-middle font-mono text-xs">
          <span className="inline-block h-3.5 w-3.5 rounded-sm border border-border" style={{ backgroundColor: value.hex }} aria-hidden="true" />
          {value.hex}
        </span>
      )
    case "number":
      return <span>{value.text}</span>
    default:
      return <span>“{value.text}”</span>
  }
}

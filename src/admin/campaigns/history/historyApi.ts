import { authFetch } from "@/lib/auth"
import { HttpError } from "@/lib/httpErrors"
import { ADMIN_CAMPAIGNS_URL } from "@/admin/campaigns/api"
import type { HistoryEntry } from "@/admin/campaigns/history/historyFormat"

export const HISTORY_PAGE_SIZE = 20

export interface HistoryPage {
  entries: HistoryEntry[]
  /** Há mais registros, mais antigos, numa próxima página. */
  hasMore: boolean
}

const asText = (value: unknown) => (typeof value === "string" ? value : null)

/** O mínimo para a linha do tempo; um registro sem data ou sem ação é descartado em vez de quebrar a tela. */
function readEntry(value: unknown): HistoryEntry | null {
  const item = value as Record<string, unknown> | null
  if (typeof item !== "object" || item === null) return null
  const id = typeof item.id === "number" ? String(item.id) : asText(item.id)
  const occurredAt = asText(item.occurredAt)
  const action = asText(item.action)
  if (!id || !occurredAt || !action) return null
  return { id, occurredAt, action, actorEmail: asText(item.actorEmail), details: asText(item.details) }
}

/** Uma página do histórico, do mais recente ao mais antigo (contrato §7.5). */
export async function getCampaignHistory(id: string, page: number, signal?: AbortSignal): Promise<HistoryPage> {
  const res = await authFetch(
    `${ADMIN_CAMPAIGNS_URL}/${encodeURIComponent(id)}/history?page=${page}&size=${HISTORY_PAGE_SIZE}`,
    { signal },
  )
  if (!res.ok) throw new HttpError(res.status)
  const body = (await res.json()) as { content?: unknown; page?: { totalPages?: unknown } } | null
  if (!Array.isArray(body?.content)) throw new Error("Resposta inesperada do histórico")
  const totalPages = typeof body.page?.totalPages === "number" ? body.page.totalPages : 0
  return {
    entries: body.content.map(readEntry).filter((entry) => entry !== null),
    hasMore: page + 1 < totalPages,
  }
}

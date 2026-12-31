/** Chamadas administrativas das novidades. Só o painel importa este módulo (`src/build.test.ts`). */
import { API_URL } from "@/lib/api"
import { authFetch } from "@/lib/auth"
import { HttpError } from "@/lib/httpErrors"
import type { Launch } from "@/lib/homeExtras"
import { IDEMPOTENCY_HEADER } from "@/lib/idempotency"

export const ADMIN_LAUNCHES_URL = `${API_URL}/api/admin/launches`

export const MAX_LAUNCHES = 8

export interface LaunchDetail extends Launch {
  /** Desligada, some da loja sem perder os produtos. */
  active: boolean
  version: number
}

export type LaunchInput = Pick<LaunchDetail, "title" | "active" | "productIds">

const JSON_HEADERS = { "Content-Type": "application/json" }

export async function listLaunches(signal?: AbortSignal): Promise<LaunchDetail[]> {
  const res = await authFetch(ADMIN_LAUNCHES_URL, { signal })
  if (!res.ok) throw new HttpError(res.status)
  const body: unknown = await res.json()
  // Salvar substitui a novidade inteira: uma resposta incompleta não pode ser editada e mandada de volta
  const valid = Array.isArray(body) && body.every((item: Partial<LaunchDetail> | null) =>
    typeof item?.id === "string" && typeof item.title === "string" && typeof item.active === "boolean" &&
    typeof item.version === "number" && Array.isArray(item.productIds))
  if (!valid) throw new Error("Resposta inesperada da lista de novidades")
  return body as LaunchDetail[]
}

/** A mesma `idempotencyKey` não cria duas vezes. */
export const createLaunch = (body: string, idempotencyKey: string) =>
  authFetch(ADMIN_LAUNCHES_URL, { method: "POST", headers: { ...JSON_HEADERS, [IDEMPOTENCY_HEADER]: idempotencyKey }, body })

export const updateLaunch = ({ id, version }: Pick<LaunchDetail, "id" | "version">, input: LaunchInput) =>
  authFetch(`${ADMIN_LAUNCHES_URL}/${id}`, { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ ...input, version }) })

export const deleteLaunch = ({ id, version }: Pick<LaunchDetail, "id" | "version">) =>
  authFetch(`${ADMIN_LAUNCHES_URL}/${id}?version=${version}`, { method: "DELETE" })

export interface LaunchProblem {
  message: string
  /** Mensagem por campo (`title`, `active`, `productIds`). */
  fields: Record<string, string>
  /** O que está na tela não é mais o que está no servidor. */
  stale: boolean
}

/** Por que a API recusou. */
export async function readProblem(res: Response): Promise<LaunchProblem> {
  if (res.status === 409) return { message: "Esta novidade foi alterada em outro lugar. A lista foi atualizada: abra de novo e refaça a mudança.", fields: {}, stale: true }
  if (res.status === 404) return { message: "Esta novidade não existe mais. A lista foi atualizada.", fields: {}, stale: true }
  const body = (await res.json().catch(() => null)) as { fields?: { field: string; message: string }[] } | null
  const fields = Object.fromEntries((Array.isArray(body?.fields) ? body.fields : []).map((f) => [f.field, f.message]))
  return {
    message: Object.keys(fields).length > 0 ? "Confira os campos destacados." : "Não foi possível salvar. Tente novamente.",
    fields,
    stale: false,
  }
}

export const NO_CONNECTION = "Não conseguimos confirmar com o servidor. Verifique a conexão e tente de novo."

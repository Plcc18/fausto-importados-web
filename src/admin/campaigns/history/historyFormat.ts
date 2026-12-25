/**
 * Histórico de uma campanha (T34): transforma os registros da API (contrato §7.5) em texto para o painel.
 * Tudo aqui é puro (sem tela), para os testes cobrirem cada formato.
 */
import { describeDiscount } from "@/admin/campaigns/collections/discountDraft"
import { BUTTON_STYLES, CAMPAIGN_TYPES, DECORATION_TYPES } from "@/lib/campaign/types"
import { FIELD_LABELS } from "@/admin/campaigns/actions"
import { collectionFieldLabel } from "@/admin/campaigns/collections/collectionsDraft"
import { BUTTON_STYLE_LABELS } from "@/admin/campaigns/content/bannerDraft"
import { DECORATION_LABELS, contentFieldLabel } from "@/admin/campaigns/content/contentDraft"
import { formatDateTime } from "@/admin/campaigns/dates"
import { TYPE_LABELS } from "@/admin/campaigns/labels"
import { CAMPAIGN_STATUSES, type CampaignStatus } from "@/admin/campaigns/types"

/** Um registro de `GET /api/admin/campaigns/{id}/history`, no formato de `/api/admin/audit`. */
export interface HistoryEntry {
  id: string
  occurredAt: string
  actorEmail: string | null
  action: string
  /** Texto com JSON (contrato §7.5); `null` ou fora do formato → só a ação aparece. */
  details: string | null
}

export const ACTION_LABELS: Record<string, string> = {
  CAMPAIGN_CREATED: "Criada",
  CAMPAIGN_UPDATED: "Editada",
  CAMPAIGN_PUBLISHED: "Publicada",
  CAMPAIGN_ACTIVATED: "Colocada no ar agora",
  CAMPAIGN_DISABLED: "Desativada",
  CAMPAIGN_REACTIVATED: "Reativada",
  CAMPAIGN_ARCHIVED: "Arquivada",
  CAMPAIGN_DUPLICATED: "Criada como cópia",
  CAMPAIGN_DELETED: "Excluída",
}

/** Nessas ações as mudanças partem do vazio (ou terminam nele): a lista de campos começa recolhida. */
const BULK_ACTIONS = new Set(["CAMPAIGN_CREATED", "CAMPAIGN_DUPLICATED", "CAMPAIGN_DELETED"])

export const STATUS_LABELS: Record<CampaignStatus, string> = {
  DRAFT: "Rascunho",
  PUBLISHED: "Publicada",
  DISABLED: "Desativada",
  ARCHIVED: "Arquivada",
}

/** Um valor pronto para a tela. */
export type HistoryValue =
  | { kind: "empty" }
  | { kind: "text"; text: string }
  /** Números: sem aspas. */
  | { kind: "number"; text: string }
  | { kind: "color"; hex: string }
  | { kind: "omitted" }

export interface FieldChange {
  path: string
  label: string
  /** Imagens: em vez das URLs (enormes), só o que aconteceu. */
  summary: string | null
  from: HistoryValue
  to: HistoryValue
}

export interface HistoryDetails {
  name: string | null
  sourceId: string | null
  truncated: boolean
  fields: FieldChange[]
  /** Uma frase por coleção adicionada, removida ou alterada. */
  collections: string[]
}

export interface HistoryItem {
  id: string
  occurredAt: string
  actorEmail: string | null
  title: string
  /** As mudanças começam recolhidas (criação, cópia, exclusão). */
  bulk: boolean
  details: HistoryDetails | null
}

type JsonObject = Record<string, unknown>
const asObject = (value: unknown): JsonObject | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as JsonObject) : null
const asString = (value: unknown) => (typeof value === "string" ? value : null)
const OMITTED = "[omitted]"
const HEX = /^#[0-9A-Fa-f]{6}$/

const oneOf = <T extends string>(options: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (options as readonly string[]).includes(value)

/** Nome do campo no painel; sem um nome conhecido, o caminho da API (melhor do que esconder a mudança). */
export function fieldLabel(path: string): string {
  if (path === "status") return "Situação"
  if (path === "publishedAt") return "Publicada em"
  return FIELD_LABELS[path] ?? contentFieldLabel(path) ?? collectionFieldLabel(path) ?? path
}

/** Largura e altura acompanham a imagem (mudam junto com ela): só fariam ruído no histórico. */
const isImageSizePath = (path: string) =>
  /^content\.(hero\.image(Desktop|Mobile)|promoImages\[\d+\]\.image)\.(width|height)$/.test(path)

const isImagePath = (path: string) =>
  /^content\.(hero\.image(Desktop|Mobile)|promoImages\[\d+\]\.image)(\.url)?$/.test(path)

export function formatValue(path: string, value: unknown): HistoryValue {
  if (value === null || value === undefined || value === "") return { kind: "empty" }
  if (value === OMITTED) return { kind: "omitted" }
  if (path === "type" && oneOf(CAMPAIGN_TYPES, value)) return { kind: "text", text: TYPE_LABELS[value] }
  if (path === "status" && oneOf(CAMPAIGN_STATUSES, value)) return { kind: "text", text: STATUS_LABELS[value] }
  if ((path === "startsAt" || path === "endsAt" || path === "publishedAt") && typeof value === "string") {
    return { kind: "text", text: formatDateTime(value) }
  }
  if (path.startsWith("theme.") && typeof value === "string" && HEX.test(value)) {
    return { kind: "color", hex: value.toUpperCase() }
  }
  if (/\.style$/.test(path) && oneOf(BUTTON_STYLES, value)) return { kind: "text", text: BUTTON_STYLE_LABELS[value] }
  if (path === "content.decorations" && Array.isArray(value)) {
    if (value.length === 0) return { kind: "empty" }
    return { kind: "text", text: value.map((item) => (oneOf(DECORATION_TYPES, item) ? DECORATION_LABELS[item] : String(item))).join(", ") }
  }
  if (/^content\.decorations\[\d+\]$/.test(path) && oneOf(DECORATION_TYPES, value)) {
    return { kind: "text", text: DECORATION_LABELS[value] }
  }
  if (typeof value === "boolean") return { kind: "text", text: value ? "Sim" : "Não" }
  if (typeof value === "number") return { kind: "number", text: String(value) }
  if (typeof value === "string") return { kind: "text", text: value }
  return { kind: "text", text: JSON.stringify(value) }
}

function imageSummary(from: unknown, to: unknown): string {
  const had = from !== null && from !== undefined && from !== ""
  const has = to !== null && to !== undefined && to !== ""
  if (!had) return "imagem adicionada"
  if (!has) return "imagem removida"
  return "imagem trocada"
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

const COLLECTION_FIELDS: Record<string, string> = { title: "título", slug: "identificador do link", position: "posição" }

function describeValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "vazio"
  return typeof value === "string" ? `“${value}”` : String(value)
}

/** Frases das mudanças nas coleções (`changes.collections`). */
function collectionSentences(value: unknown): string[] {
  const collections = asObject(value)
  if (!collections) return []
  const name = (item: JsonObject) => `“${asString(item.title) ?? asString(item.slug) ?? "sem título"}”`
  const products = (item: JsonObject) =>
    typeof item.products === "number" ? ` (${plural(item.products, "produto", "produtos")})` : ""
  const ownDiscounts = (item: JsonObject) => {
    const entry = asObject(item.productDiscounts)
    return entry && typeof entry.count === "number" ? entry.count : 0
  }
  const discounts = (item: JsonObject) => {
    const own = ownDiscounts(item)
    const all = describeDiscount(item.discount)
    const parts = [all && `desconto de ${all}`, own && `desconto próprio em ${plural(own, "produto", "produtos")}`].filter(Boolean)
    return parts.length ? `, com ${parts.join(" e ")}` : ""
  }
  const list = (key: string) => (Array.isArray(collections[key]) ? (collections[key] as unknown[]).map(asObject).filter((x) => x !== null) : [])

  const sentences = [
    ...list("added").map((item) => `Coleção ${name(item)} adicionada${products(item)}${discounts(item)}`),
    ...list("removed").map((item) => `Coleção ${name(item)} removida${products(item)}`),
  ]
  // Tirar ou pôr uma coleção muda a posição das seguintes: isso não foi uma escolha do admin, então não aparece
  const listChanged = list("added").length > 0 || list("removed").length > 0
  for (const item of list("changed")) {
    const parts: string[] = []
    const changes = asObject(item.changes) ?? {}
    for (const [field, change] of Object.entries(changes)) {
      const fromTo = asObject(change)
      if (!fromTo) continue
      if (field === "position") {
        if (listChanged) continue
        // A API conta do zero; no painel, a primeira coleção é a 1
        const place = (value: unknown) => (typeof value === "number" ? value + 1 : value)
        parts.push(`posição de ${describeValue(place(fromTo.from))} para ${describeValue(place(fromTo.to))}`)
        continue
      }
      if (field === "discount") {
        const from = describeDiscount(fromTo.from)
        const to = describeDiscount(fromTo.to)
        parts.push(from && to ? `desconto de ${from} para ${to}` : to ? `desconto de ${to} adicionado` : `desconto${from ? ` de ${from}` : ""} retirado`)
        continue
      }
      parts.push(`${COLLECTION_FIELDS[field] ?? field} de ${describeValue(fromTo.from)} para ${describeValue(fromTo.to)}`)
    }
    const count = (key: string) => {
      const entry = asObject(item[key])
      return entry && typeof entry.count === "number" ? entry.count : 0
    }
    const added = count("productsAdded")
    const removed = count("productsRemoved")
    if (added) parts.push(`${plural(added, "produto adicionado", "produtos adicionados")}`)
    if (removed) parts.push(`${plural(removed, "produto removido", "produtos removidos")}`)
    const own = ownDiscounts(item)
    if (own) parts.push(`desconto próprio alterado em ${plural(own, "produto", "produtos")}`)
    if (item.productsReordered === true) parts.push("ordem dos produtos alterada")
    if (parts.length === 0 && listChanged) continue
    // A API só manda o identificador das alteradas; com o título trocado, vale o novo
    const titleChange = asObject(changes.title)
    const title = asString(titleChange?.to) ?? asString(item.title) ?? asString(item.slug) ?? "sem título"
    sentences.push(parts.length ? `Coleção “${title}”: ${parts.join("; ")}` : `Coleção “${title}” alterada`)
  }
  return sentences
}

/** Confere o texto de `details`. Fora do formato → `null` (a tela mostra só a ação, sem quebrar). */
export function parseDetails(details: string | null): HistoryDetails | null {
  if (!details) return null
  let body: JsonObject | null
  try {
    body = asObject(JSON.parse(details))
  } catch {
    return null
  }
  if (!body) return null
  const changes = asObject(body.changes) ?? {}
  const fields: FieldChange[] = []
  for (const [path, change] of Object.entries(changes)) {
    if (path === "collections" || isImageSizePath(path)) continue
    const fromTo = asObject(change)
    if (!fromTo) continue
    fields.push({
      path,
      label: fieldLabel(path),
      summary: isImagePath(path) ? imageSummary(fromTo.from, fromTo.to) : null,
      from: formatValue(path, fromTo.from),
      to: formatValue(path, fromTo.to),
    })
  }
  return {
    name: asString(body.name),
    sourceId: asString(body.sourceId),
    truncated: body.truncated === true,
    fields,
    collections: collectionSentences(changes.collections),
  }
}

export function toHistoryItem(entry: HistoryEntry): HistoryItem {
  return {
    id: entry.id,
    occurredAt: entry.occurredAt,
    actorEmail: entry.actorEmail,
    title: ACTION_LABELS[entry.action] ?? entry.action,
    bulk: BULK_ACTIONS.has(entry.action),
    details: parseDetails(entry.details),
  }
}

/** Quantas mudanças o item lista (campos + frases de coleções). */
export const changeCount = (details: HistoryDetails | null) =>
  details ? details.fields.length + details.collections.length : 0

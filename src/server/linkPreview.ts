/**
 * Prévia dos links de produto (foto, nome e preço) no WhatsApp, no Instagram e em outros aplicativos. Roda como função
 * de borda da Vercel; ver `api/previa.ts`.
 *
 * Os robôs que montam a prévia não executam JavaScript: só leem as metatags do HTML. Por isso o `vercel.json` manda
 * para cá **apenas os robôs** (pelo User-Agent); quem abre o link recebe o `index.html` direto, e uma falha aqui ou na
 * API nunca afeta a loja. A resposta é o próprio `index.html`, com as metatags do produto no lugar das da loja.
 *
 * O preço é o cadastrado, e não o de campanha: os aplicativos guardam a prévia, que mostraria a promoção depois do fim.
 */
import { withTransformation } from "../lib/campaign/image"
import { DEFAULT_API_ORIGIN } from "./authProxy"

/** Os aplicativos desistem em poucos segundos. Com a API dormindo, vale a prévia padrão (e a tentativa já a acorda). */
export const PRODUCT_TIMEOUT_MS = 5_000

/** 10 minutos na rede da Vercel; por mais um dia, responde com a cópia enquanto busca a nova. */
const CACHE = "public, max-age=0, s-maxage=600, stale-while-revalidate=86400"

const PRODUCT_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** O trecho do `index.html` com as metatags da loja, que dá lugar às do produto. */
export const PREVIEW_BLOCK = /<!-- previa -->[\s\S]*?<!-- \/previa -->/

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>

interface PreviewProduct {
  name: string
  brand: string
  description: string
  price: number
  size: string
  image: string
  inStock: boolean
}

const text = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "")

function parseProduct(body: unknown): PreviewProduct | null {
  const data = (body ?? {}) as Record<string, unknown>
  if (!text(data.name) || typeof data.price !== "number" || !Number.isFinite(data.price)) return null
  return {
    name: text(data.name),
    brand: text(data.brand),
    description: text(data.description),
    price: data.price,
    size: text(data.size),
    image: text(data.image),
    inStock: data.inStock !== false,
  }
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ESCAPES[char])

const shorten = (value: string, max: number) => (value.length <= max ? value : `${value.slice(0, max).replace(/\s+\S*$/, "")}…`)

function previewTags(product: PreviewProduct, pageUrl: string): string {
  const price = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(product.price)
  const title = [product.name, product.brand].filter(Boolean).join(" · ")
  const facts = [product.inStock ? price : "Esgotado no momento", product.size && `${product.size}ml`].filter(Boolean).join(" · ")
  const description = [facts, shorten(product.description, 120)].filter(Boolean).join(". ")
  const meta = (attribute: "property" | "name", key: string, content: string) =>
    `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`
  return [
    `<title>${escapeHtml(title)}</title>`,
    meta("name", "description", description),
    meta("property", "og:type", "website"),
    meta("property", "og:site_name", "Fausto Importados"),
    meta("property", "og:locale", "pt_BR"),
    meta("property", "og:title", title),
    meta("property", "og:description", description),
    meta("property", "og:url", pageUrl),
    // JPEG com fundo branco e no formato largo: é o que o WhatsApp mostra grande, e pesa dezenas de KB
    ...(product.image.startsWith("https://") ? [
      meta("property", "og:image", withTransformation(product.image, "c_pad,b_white,w_1200,h_630,f_jpg,q_auto")),
      meta("property", "og:image:alt", product.name),
    ] : []),
    meta("name", "twitter:card", "summary_large_image"),
  ].join("\n    ")
}

/** `null` em qualquer problema: a prévia da loja serve no lugar. */
async function readOrNull<T>(read: () => Promise<T | null>): Promise<T | null> {
  try { return await read() }
  catch { return null }
}

export async function handleLinkPreview(
  request: Request,
  env: { API_ORIGIN?: string },
  fetcher: Fetcher = (input, init) => fetch(input, init),
): Promise<Response> {
  const url = new URL(request.url)
  const id = url.searchParams.get("id") ?? /^\/produto\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? ""
  if (!PRODUCT_ID.test(id)) return new Response("Not found", { status: 404 })

  const [page, product] = await Promise.all([
    readOrNull(async () => {
      const response = await fetcher(new URL("/index.html", url).toString())
      const html = response.ok ? await response.text() : ""
      return PREVIEW_BLOCK.test(html) ? html : null
    }),
    readOrNull(async () => {
      const response = await fetcher(new URL(`/api/product/${id}`, env.API_ORIGIN?.trim() || DEFAULT_API_ORIGIN).toString(), {
        signal: AbortSignal.timeout(PRODUCT_TIMEOUT_MS),
      })
      return response.ok ? parseProduct(await response.json()) : null
    }),
  ])

  const pageUrl = new URL(`/produto/${id}`, url).toString()
  const tags = product && previewTags(product, pageUrl)
  // Sem o index.html (os endereços de teste pedem login, até para esta função), um HTML só com a prévia
  const html = page
    ? (tags ? page.replace(PREVIEW_BLOCK, () => tags) : page)
    : `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8" />${tags ?? "<title>Fausto Importados</title>"}</head><body><a href="/">Fausto Importados</a></body></html>`
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      // só a resposta completa é guardada: a prévia padrão não pode ficar no lugar da do produto
      "cache-control": page && tags ? CACHE : "no-store",
    },
  })
}

import fs from "node:fs"
import path from "node:path"
import { describe, expect, it, vi } from "vitest"
import { DEFAULT_API_ORIGIN } from "./authProxy"
import { handleLinkPreview, PREVIEW_BLOCK } from "./linkPreview"

const ID = "29510175-abbb-464f-bbd3-abf21be9eb33"
const SITE = "https://loja.test"
const INDEX = fs.readFileSync(path.resolve(__dirname, "../../index.html"), "utf8")
const product = {
  id: ID, name: "Yara", brand: "Lattafa", description: "Abre com notas de orquídea.", price: 225, size: "100", inStock: true,
  image: "https://res.cloudinary.com/loja/image/upload/v1/yara.png",
}

interface Options { api?: () => Promise<Response>; index?: () => Promise<Response>; query?: string }
async function preview({ api = async () => Response.json(product), index = async () => new Response(INDEX), query = `?id=${ID}` }: Options = {}) {
  const fetcher = vi.fn(async (url: string) => (url === `${SITE}/index.html` ? index() : api()))
  const response = await handleLinkPreview(new Request(`${SITE}/api/previa${query}`), {}, fetcher)
  const html = await response.text()
  const meta = (key: string) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1]
  return { response, html, meta, fetcher, cache: response.headers.get("cache-control") }
}

describe("prévia do link de produto", () => {
  it("mostra foto, nome e preço, sobre o mesmo index.html da loja", async () => {
    const { response, html, meta, fetcher, cache } = await preview()
    expect(meta("og:title")).toBe("Yara · Lattafa")
    expect(meta("og:description")).toMatch(/^R\$\s225,00 · 100ml\. Abre com notas de orquídea\.$/)
    expect(meta("og:image")).toBe("https://res.cloudinary.com/loja/image/upload/c_pad,b_white,w_1200,h_630,f_jpg,q_auto/v1/yara.png")
    expect(meta("og:url")).toBe(`${SITE}/produto/${ID}`)
    expect(html.match(/<title>/g)).toHaveLength(1)
    expect(html.match(/property="og:image"/g)).toHaveLength(1)
    expect(html).toContain('<div id="root">')
    expect(response.headers.get("content-type")).toContain("text/html")
    expect(cache).toContain("s-maxage=600")
    expect(fetcher.mock.calls.map(([url]) => url)).toContain(`${DEFAULT_API_ORIGIN}/api/product/${ID}`)
  })

  it("esgotado: diz isso no lugar do preço", async () => {
    const { meta } = await preview({ api: async () => Response.json({ ...product, inStock: false }) })
    expect(meta("og:description")).toMatch(/^Esgotado no momento · 100ml/)
  })

  it("o texto do cadastro não vira HTML, e descrição longa é cortada entre palavras", async () => {
    const { html, meta } = await preview({
      api: async () => Response.json({ ...product, name: '"><script>alert(1)</script> $& $1', description: "palavra ".repeat(60) }),
    })
    expect(html).not.toContain("<script>alert(1)")
    expect(meta("og:title")).toBe("&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; $&amp; $1 · Lattafa")
    expect(meta("og:description")).toMatch(/palavra…$/)
  })

  it.each<[string, () => Promise<Response>]>([
    ["API dormindo ou fora", async () => { throw new DOMException("", "TimeoutError") }],
    ["erro da API", async () => new Response("", { status: 503 })],
    ["produto que não existe", async () => new Response("", { status: 404 })],
    ["resposta que não é de produto", async () => Response.json({ name: "Yara" })],
  ])("%s: prévia padrão da loja, que não fica guardada", async (_, api) => {
    const { response, meta, cache } = await preview({ api })
    expect([response.status, cache, meta("og:title")]).toEqual([200, "no-store", "Fausto Importados"])
    expect(meta("og:image")).toMatch(/^https:\/\/.+\/previa\.jpg$/)
  })

  it("sem o index.html, ainda mostra a prévia, mas nunca guarda a página incompleta", async () => {
    const { html, meta, cache } = await preview({ index: async () => new Response("login", { status: 401 }) })
    expect([meta("og:title"), cache]).toEqual(["Yara · Lattafa", "no-store"])
    expect(html).not.toContain("login")
  })

  it.each(["", "?id=", "?id=../orders", `?id=${ID}/x`])("só consulta a API com um identificador válido (%s)", async (query) => {
    const { response, fetcher } = await preview({ query })
    expect(response.status).toBe(404)
    expect(fetcher).not.toHaveBeenCalled()
  })
})

it("o index.html tem o trecho da prévia e a imagem padrão existe, leve o bastante para o WhatsApp", () => {
  expect(INDEX.match(new RegExp(PREVIEW_BLOCK, "g"))).toHaveLength(1)
  expect(fs.statSync(path.resolve(__dirname, "../../public/previa.jpg")).size).toBeLessThan(300_000)
})

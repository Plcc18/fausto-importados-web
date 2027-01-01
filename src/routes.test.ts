import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import vercelConfig from "../vercel.json"
import { ERROR_ROUTE_CODES, productPath, ROUTES, safeNextPath } from "./routes"

const { rewrites: allRewrites, headers: headerRules } = vercelConfig as {
  rewrites: { source: string; destination: string }[]
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

// Rewrites para a função /api/* (proxy da API, ex.: /auth/*) ou para fora são proxies; os demais são rotas do SPA.
const isProxy = (r: { destination: string }) => /^(https?:\/\/|\/api\/)/.test(r.destination)
const rewrites = allRewrites.filter((r) => !isProxy(r))
const proxies = allRewrites.filter(isProxy)

/** Mini-matcher dos `source` usados em vercel.json: literais e `:param(a|b|c)`. */
function matchesRewrite(source: string, pathname: string): boolean {
  const pattern = source.replace(/:\w+\(([^)]+)\)/g, "($1)")
  return new RegExp(`^${pattern}/?$`).test(pathname)
}
const rewritten = (pathname: string) => rewrites.some((r) => matchesRewrite(r.source, pathname))

describe("vercel.json × proxy de /auth", () => {
  it("só /auth/* é repassado para a API (login, refresh e logout ficam na mesma origem do front)", () => {
    expect(proxies).toHaveLength(1)
    const [proxy] = proxies
    expect(proxy.source).toBe("/auth/:path*")
    // passa pela função de borda, que acrescenta o IP do visitante e o segredo. O caminho vai em ?path= porque um
    // catch-all em arquivo ([...path].ts) NÃO casa /auth/mfa/setup (mais de um segmento): deu 404 em produção
    expect(proxy.destination).toBe("/api/auth?path=:path*")
    // o proxy não vaza para o resto do site: o 404 real das demais URLs continua valendo
    expect(rewritten("/auth/refresh")).toBe(false)
  })

  it("a função de borda do proxy existe onde o rewrite aponta", () => {
    const file = path.resolve(__dirname, "../api/auth.ts")
    expect(fs.existsSync(file)).toBe(true)
    // nada de pasta api/auth/ ao lado: confundiria o roteamento da função
    expect(fs.existsSync(path.resolve(__dirname, "../api/auth"))).toBe(false)
    expect(fs.readFileSync(file, "utf-8")).toContain('runtime: "edge"')
  })
})

describe("vercel.json × rotas do app", () => {
  it("não há fallback catch-all (URLs inexistentes precisam de 404 real)", () => {
    for (const r of rewrites) {
      expect(r.source).not.toMatch(/\(\.\*\)|:path\*|\*/)
    }
    expect(rewritten("/qualquer-coisa")).toBe(false)
    expect(rewritten("/admin/xyz")).toBe(false)
    expect(rewritten("/erro/999")).toBe(false)
  })

  it("toda rota (exceto a home, servida pelo index.html) tem rewrite para o SPA", () => {
    for (const path of Object.values(ROUTES)) {
      if (path === ROUTES.home) continue
      expect(rewritten(path), `falta rewrite para ${path}`).toBe(true)
    }
    for (const code of ERROR_ROUTE_CODES) {
      expect(rewritten(`/erro/${code}`), `falta rewrite para /erro/${code}`).toBe(true)
    }
  })

  it("página de produto: só identificadores no formato da API; o resto dá 404 real", () => {
    const id = "29510175-abbb-464f-bbd3-abf21be9eb33"
    expect(rewritten(productPath(id))).toBe(true)
    for (const path of ["/produto", "/produto/", "/produto/yara", `/produto/${id}0`, `/produto/${id}/editar`, `/produto/x/${id}`]) {
      expect(rewritten(path), path).toBe(false)
    }
  })

  it("não sobra rewrite de rota que não existe mais (o endereço antigo do painel dá 404)", () => {
    const known = new Set<string>(Object.values(ROUTES))
    for (const r of rewrites) {
      if (r.source.startsWith("/erro/") || r.source.startsWith("/produto/")) continue
      expect(known.has(r.source), `rewrite órfão: ${r.source}`).toBe(true)
    }
    expect(rewritten("/nexus-24")).toBe(false)
    expect(rewritten("/nexus-24/login")).toBe(false)
  })

  it("todo rewrite aponta para o index.html", () => {
    for (const r of rewrites) expect(r.destination).toBe("/index.html")
  })

  it("aceita barra final nas rotas válidas", () => {
    expect(rewritten("/termos/")).toBe(true)
  })
})

describe("vercel.json × cabeçalhos de segurança", () => {
  const all = headerRules.find((rule) => rule.source === "/(.*)")?.headers ?? []
  const value = (key: string) => all.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value

  it("o site não pode ser embutido em iframe (clickjacking) e o navegador não adivinha tipos de arquivo", () => {
    expect(value("X-Frame-Options")).toBe("DENY")
    expect(value("Content-Security-Policy")).toContain("frame-ancestors 'none'")
    expect(value("X-Content-Type-Options")).toBe("nosniff")
    expect(value("Referrer-Policy")).toBeTruthy()
  })
})

describe("rotas da área administrativa", () => {
  it("usam caminhos convencionais: a proteção real está na API, não em um endereço secreto", () => {
    expect(ROUTES.admin).toBe("/admin")
    expect(ROUTES.adminReport).toBe("/admin/relatorio")
    expect(ROUTES.adminCampaigns).toBe("/admin/campanhas")
    expect(ROUTES.login).toBe("/entrar")
  })

  it("a área de campanhas abre direto pela URL, e só no endereço exato", () => {
    expect(rewritten("/admin/campanhas")).toBe(true)
    expect(rewritten("/admin/campanhas/")).toBe(true)
    expect(rewritten("/admin/campanhas/xyz")).toBe(false)
  })

  it("a área de novidades também", () => {
    expect(ROUTES.adminLaunches).toBe("/admin/novidades")
    expect(rewritten("/admin/novidades")).toBe(true)
    expect(rewritten("/admin/novidades/xyz")).toBe(false)
  })
})

describe("safeNextPath (para onde voltar depois de entrar)", () => {
  it("aceita só caminhos internos", () => {
    expect(safeNextPath("/admin")).toBe("/admin")
    expect(safeNextPath("/admin/relatorio?periodo=mes")).toBe("/admin/relatorio?periodo=mes")
    expect(safeNextPath("/")).toBe("/")
  })

  it("recusa redirecionamento para outros sites e valores esquisitos", () => {
    expect(safeNextPath("https://evil.example")).toBeNull()
    expect(safeNextPath("//evil.example")).toBeNull()
    expect(safeNextPath("/\\evil.example")).toBeNull()
    expect(safeNextPath("javascript:alert(1)")).toBeNull()
    expect(safeNextPath("")).toBeNull()
    expect(safeNextPath(null)).toBeNull()
    expect(safeNextPath(undefined)).toBeNull()
  })

  it("não volta para a própria tela de entrar (evita laço)", () => {
    expect(safeNextPath("/entrar")).toBeNull()
    expect(safeNextPath("/entrar?next=%2Fadmin")).toBeNull()
  })
})

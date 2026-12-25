import { describe, expect, it } from "vitest"
import { fieldLabel, formatValue, parseDetails, toHistoryItem, changeCount } from "./historyFormat"

/** O exemplo do contrato (§7.5). */
const CONTRACT_EXAMPLE = {
  name: "Black Friday 2026", status: "PUBLISHED", version: 4,
  changes: {
    status: { from: "DRAFT", to: "PUBLISHED" },
    "theme.dark.primary": { from: "#000000", to: "#c1121f" },
    "content.hero.buttons[0].label": { from: null, to: "Ver ofertas" },
    collections: {
      added: [{ slug: "kits", title: "Kits", products: 3 }],
      removed: [{ slug: "sobra", title: "Sobra", products: 1 }],
      changed: [{
        slug: "ofertas",
        changes: { title: { from: "Ofertas", to: "Ofertas Black Friday" } },
        productsAdded: { count: 25, ids: ["3f2a"] },
        productsRemoved: { count: 1, ids: ["9b7e"] },
        productsReordered: true,
      }],
    },
  },
}

describe("parseDetails", () => {
  it("traduz o exemplo do contrato: campos com nome do painel e coleções em frases", () => {
    const details = parseDetails(JSON.stringify(CONTRACT_EXAMPLE))!

    expect(details.name).toBe("Black Friday 2026")
    expect(details.fields).toEqual([
      { path: "status", label: "Situação", summary: null, from: { kind: "text", text: "Rascunho" }, to: { kind: "text", text: "Publicada" } },
      { path: "theme.dark.primary", label: "Modo escuro · Destaque", summary: null, from: { kind: "color", hex: "#000000" }, to: { kind: "color", hex: "#C1121F" } },
      { path: "content.hero.buttons[0].label", label: "Botão 1 · Texto", summary: null, from: { kind: "empty" }, to: { kind: "text", text: "Ver ofertas" } },
    ])
    expect(details.collections).toEqual([
      "Coleção “Kits” adicionada (3 produtos)",
      "Coleção “Sobra” removida (1 produto)",
      "Coleção “Ofertas Black Friday”: título de “Ofertas” para “Ofertas Black Friday”; 25 produtos adicionados; 1 produto removido; ordem dos produtos alterada",
    ])
    expect(changeCount(details)).toBe(6)
  })

  it("publicação: \"Publicada em\" com data no horário de Fortaleza", () => {
    const details = parseDetails(JSON.stringify({ changes: { publishedAt: { from: null, to: "2026-11-28T18:00:00Z" } } }))!

    expect(details.fields[0]).toMatchObject({ label: "Publicada em", to: { kind: "text", text: "28/11/2026 às 15:00" } })
  })

  it("coleções alteradas: pelo título novo quando ele mudou; posição contada a partir de 1", () => {
    const details = parseDetails(JSON.stringify({
      changes: {
        collections: {
          changed: [
            { slug: "ofertas", changes: { title: { from: "Ofertas", to: "Ofertas BF" } } },
            { slug: "kits", changes: { position: { from: 1, to: 0 } } },
          ],
        },
      },
    }))!

    expect(details.collections).toEqual([
      "Coleção “Ofertas BF”: título de “Ofertas” para “Ofertas BF”",
      "Coleção “kits”: posição de 2 para 1",
    ])
  })

  it("descontos: da coleção e próprios dos produtos (T43)", () => {
    const percent = (value: number) => ({ type: "PERCENT", value })
    const details = parseDetails(JSON.stringify({
      changes: {
        collections: {
          added: [{ slug: "kits", title: "Kits", products: 3, discount: percent(10), productDiscounts: { count: 1, items: [] } }],
          changed: [
            { slug: "a", changes: { discount: { from: null, to: percent(20) } } },
            { slug: "b", changes: { discount: { from: percent(20), to: percent(30) } } },
            { slug: "c", changes: { discount: { from: percent(30), to: null } } },
            { slug: "d", productDiscounts: { count: 2, items: [{ id: "p1", from: null, to: percent(5) }] } },
          ],
        },
      },
    }))!

    expect(details.collections).toEqual([
      "Coleção “Kits” adicionada (3 produtos), com desconto de 10% e desconto próprio em 1 produto",
      "Coleção “a”: desconto de 20% adicionado",
      "Coleção “b”: desconto de 20% para 30%",
      "Coleção “c”: desconto de 30% retirado",
      "Coleção “d”: desconto próprio alterado em 2 produtos",
    ])
  })

  it("tirar uma coleção não lista a mudança de posição das seguintes (efeito, não escolha)", () => {
    const details = parseDetails(JSON.stringify({
      changes: {
        collections: {
          removed: [{ slug: "a", title: "A", products: 2 }],
          changed: [
            { slug: "b", changes: { position: { from: 1, to: 0 } } },
            { slug: "c", changes: { position: { from: 2, to: 1 } }, productsAdded: { count: 1, ids: ["p"] } },
          ],
        },
      },
    }))!

    expect(details.collections).toEqual(["Coleção “A” removida (2 produtos)", "Coleção “c”: 1 produto adicionado"])
  })

  it("imagens: só o que aconteceu, nunca as URLs", () => {
    const details = parseDetails(JSON.stringify({
      changes: {
        "content.hero.imageDesktop.url": { from: "https://res.cloudinary.com/x/a.jpg", to: "https://res.cloudinary.com/x/b.jpg" },
        "content.hero.imageMobile.url": { from: null, to: "https://res.cloudinary.com/x/c.jpg" },
        "content.promoImages[1].image.url": { from: "https://res.cloudinary.com/x/d.jpg", to: null },
      },
    }))!

    expect(details.fields.map((f) => [f.label, f.summary])).toEqual([
      ["Imagem do banner", "imagem trocada"],
      ["Imagem do banner no celular", "imagem adicionada"],
      ["Imagem de divulgação 2 · Imagem", "imagem removida"],
    ])
  })

  it("largura e altura das imagens ficam de fora: acompanham a própria imagem", () => {
    const details = parseDetails(JSON.stringify({
      changes: {
        "content.hero.imageDesktop.url": { from: "https://res.cloudinary.com/x/a.jpg", to: null },
        "content.hero.imageDesktop.width": { from: 1920, to: null },
        "content.hero.imageMobile.height": { from: 1350, to: null },
        "content.promoImages[0].image.width": { from: 1200, to: null },
      },
    }))!

    expect(details.fields.map((f) => f.path)).toEqual(["content.hero.imageDesktop.url"])
  })

  it("cópia: guarda a campanha de origem; registro grande: avisa que foi resumido", () => {
    const details = parseDetails(JSON.stringify({ sourceId: "orig-1", truncated: true, changes: { name: { from: null, to: "[omitted]" } } }))!

    expect(details.sourceId).toBe("orig-1")
    expect(details.truncated).toBe(true)
    expect(details.fields[0].to).toEqual({ kind: "omitted" })
  })

  it.each([
    ["vazio", null],
    ["JSON quebrado (registro cortado)", "{\"name\": \"Bla"],
    ["JSON que não é objeto", "[1, 2]"],
  ])("%s → null, sem lançar erro", (_, details) => {
    expect(parseDetails(details)).toBeNull()
  })

  it("mudança fora do formato é ignorada; campo desconhecido aparece com o caminho da API", () => {
    const details = parseDetails(JSON.stringify({ changes: { name: "sem from/to", "novo.campo": { from: 1, to: 2 } } }))!

    expect(details.fields).toEqual([
      { path: "novo.campo", label: "novo.campo", summary: null, from: { kind: "number", text: "1" }, to: { kind: "number", text: "2" } },
    ])
  })
})

describe("formatValue", () => {
  it.each([
    ["type", "CHRISTMAS", { kind: "text", text: "Natal" }],
    ["startsAt", "2026-11-27T03:00:00Z", { kind: "text", text: "27/11/2026 às 00:00" }],
    ["content.decorations", ["SNOW", "STARS"], { kind: "text", text: "Neve, Estrelas" }],
    ["content.decorations", [], { kind: "empty" }],
    ["content.decorations[0]", "HEARTS", { kind: "text", text: "Corações" }],
    ["content.hero.buttons[1].style", "SECONDARY", { kind: "text", text: "Secundário" }],
    ["priority", 20, { kind: "number", text: "20" }],
    ["description", "", { kind: "empty" }],
    ["name", "#123456", { kind: "text", text: "#123456" }], // cor só no tema
  ])("%s = %j", (path, value, expected) => {
    expect(formatValue(path, value)).toEqual(expected)
  })
})

describe("fieldLabel", () => {
  it.each([
    ["name", "Nome"],
    ["theme.light.gold.mid", "Modo claro · Dourado: tom principal"],
    ["content.topBar.text", "Texto da faixa"],
    ["content.promoImages[0].link", "Imagem de divulgação 1 · Link"],
  ])("%s → %s", (path, label) => {
    expect(fieldLabel(path)).toBe(label)
  })
})

describe("toHistoryItem", () => {
  it("nome da ação; criação começa recolhida; ação desconhecida aparece como veio", () => {
    const base = { id: "1", occurredAt: "2026-11-28T12:00:00Z", actorEmail: "a@b.com", details: null }

    expect(toHistoryItem({ ...base, action: "CAMPAIGN_UPDATED" })).toMatchObject({ title: "Editada", bulk: false, details: null })
    expect(toHistoryItem({ ...base, action: "CAMPAIGN_CREATED" })).toMatchObject({ title: "Criada", bulk: true })
    expect(toHistoryItem({ ...base, action: "CAMPAIGN_DUPLICATED" })).toMatchObject({ title: "Criada como cópia", bulk: true })
    expect(toHistoryItem({ ...base, action: "CAMPAIGN_RENAMED" }).title).toBe("CAMPAIGN_RENAMED")
  })
})

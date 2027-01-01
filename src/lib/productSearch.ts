/**
 * Busca da loja, feita no aparelho do cliente sobre o catálogo já carregado. Procura no nome, na marca, no gênero, na
 * família e na descrição (que cita o perfume de referência), nessa ordem de peso. Ignora acentos e a ordem das
 * palavras, e corrige a digitação só da palavra que não existe em nenhum produto.
 */
import type { Product } from "@/lib/types"

interface Word {
  /** Sem acento, maiúscula nem pontuação: "Elysée" → "elysee", "Qaa'ed" → "qaaed". */
  plain: string
  /** Sem plural nem a vogal do gênero: "cítrico" e "cítricas" → "citric". */
  stem: string
  /** Como foi escrita, para mostrar ao cliente. */
  written: string
}

interface Entry {
  id: string
  gender: string
  fields: { words: Word[]; weight: number }[]
}

interface Index {
  entries: Entry[]
  /** Palavras para as quais a digitação pode ser corrigida. */
  vocabulary: Map<string, { word: Word; weight: number }>
}

const WEIGHT = { name: 10, brand: 6, kind: 4, description: 1 }

const stemOf = (plain: string) => {
  const singular = plain.length > 3 ? plain.replace(/s$/, "") : plain
  return singular.length > 4 ? singular.replace(/[aeo]$/, "") : singular
}
const toWord = (written: string): Word => {
  const plain = written.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "")
  return { plain, stem: stemOf(plain), written }
}
const wordsOf = (text: string | undefined) => ((text ?? "").match(/[\p{L}\p{M}\p{N}'’]+/gu) ?? []).map(toWord).filter((w) => w.plain)

/** Palavras que não ajudam a escolher: quase todo pedido vem com "perfume". */
const IGNORED = new Set(
  "a o as os e de da do das dos em no na com para pra por um uma que quero perfume perfumes fragrancia fragrancias importado importados importada".split(" "),
)

/** O que os clientes escrevem de outro jeito. Erro de digitação não entra aqui: a correção já resolve. */
const NICKNAMES: [RegExp, string][] = [
  [/\bbody-?splash\b/gi, "Body Splash"],
  [/\bone million\b/gi, "1 Million"],
  [/\bjpg\b/gi, "Jean Paul Gaultier"],
  [/\bck\b/gi, "Calvin Klein"],
]

/** Marcas dos Emirados, para "perfume árabe": o cadastro não guarda a origem. Marca árabe nova entra aqui. */
const ARABIC_BRANDS = new Set(
  ["Lattafa", "Maison Alhambra", "Al Wataniah", "Fragrance World", "French Avenue", "Armaf", "Zimaya", "Manasik", "Ajmal", "Afnan", "Rasasi", "Al Haramain", "Orientica", "Khadlaj"]
    .map((brand) => brand.toLowerCase()),
)

/**
 * "Lataffa" também aparece no cadastro. Sem isto, quem escreve assim acharia só os produtos cadastrados com o erro, e
 * não o resto da marca.
 */
const brandOf = (product: Product) => product.brand.replace(/\blataffa\b/i, "Lattafa").trim()

/** Gênero pedido, pelo radical: vale só o do cadastro, porque a descrição de um masculino também fala em "feminino". */
const GENDER_STEMS: Record<string, string> = {
  feminin: "feminino", mulher: "feminino", masculin: "masculino", homem: "masculino", homen: "masculino", unissex: "unissex", unisex: "unissex",
}

/** Outras palavras que respondem ao mesmo pedido, pelo radical; valem um pouco menos que a escrita pelo cliente. */
const RELATED: Record<string, string[]> = {
  doce: ["gourmand", "adocicado"],
  docinh: ["doce", "gourmand", "adocicado"],
  fresc: ["citrico", "aquatico"],
  vanill: ["baunilha"],
  baunilh: ["vanille"],
  chocolat: ["cacau"],
  madeir: ["amadeirado"],
  flor: ["floral"],
  frut: ["frutado"],
  marinh: ["aquatico"],
}
const RELATED_FACTOR = 0.8

function buildIndex(products: readonly Product[]): Index {
  const vocabulary: Index["vocabulary"] = new Map()
  const entries = products.map((product): Entry => {
    const brand = brandOf(product)
    const isArabic = ARABIC_BRANDS.has(brand.toLowerCase())
    const kind = [product.category, product.olfactiveFamily, product.bodySplash && "body splash", isArabic && "árabe"]
    const fields = [
      { words: wordsOf(product.name), weight: WEIGHT.name },
      { words: wordsOf(brand), weight: WEIGHT.brand },
      { words: wordsOf(kind.filter(Boolean).join(" ").toLowerCase()), weight: WEIGHT.kind },
      { words: wordsOf(product.description), weight: WEIGHT.description },
    ]
    for (const { words, weight } of fields) {
      for (const word of words) {
        if (word.plain.length >= 4 && weight > (vocabulary.get(word.plain)?.weight ?? 0)) vocabulary.set(word.plain, { word, weight })
      }
    }
    return { id: product.id, gender: product.category.toLowerCase(), fields }
  })
  return { entries, vocabulary }
}

/** O catálogo só muda quando a API responde: o índice não precisa ser refeito a cada letra. */
const indexes = new WeakMap<readonly Product[], Index>()
function indexOf(products: readonly Product[]): Index {
  let index = indexes.get(products)
  if (!index) indexes.set(products, (index = buildIndex(products)))
  return index
}

/** Quanto um produto responde a uma palavra; 0 se não responde. */
function wordScore(entry: Entry, asked: Word): number {
  const gender = GENDER_STEMS[asked.stem]
  if (gender) return entry.gender === gender ? WEIGHT.kind * 2 : 0

  const options = [asked, ...(RELATED[asked.stem] ?? []).map(toWord)]
  let best = 0
  for (const { words, weight } of entry.fields) {
    // O começo da palavra já vale, para a lista acompanhar a digitação; na descrição, só a partir de 4 letras
    const minPrefix = weight === WEIGHT.description ? 4 : /^\d/.test(asked.plain) ? 2 : 1
    for (const option of options) {
      const factor = option === asked ? 1 : RELATED_FACTOR
      for (const word of words) {
        const match = word.plain === option.plain ? 2
          : word.stem === option.stem ? 1.9
          : option.plain.length >= minPrefix && word.plain.startsWith(option.plain) ? 1.5 : 0
        best = Math.max(best, match * weight * factor)
      }
    }
  }
  return best
}

/**
 * Erros (letra trocada, a mais, a menos ou invertida com a vizinha) entre o que foi escrito e a palavra inteira, e
 * entre o que foi escrito e o começo dela, para quem ainda está digitando.
 */
function typos(written: string, word: string): { whole: number; start: number } {
  let beforeLast: number[] = []
  let last = Array.from({ length: word.length + 1 }, (_, i) => i)
  for (let i = 1; i <= written.length; i++) {
    const row = [i]
    for (let j = 1; j <= word.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (written[i - 1] === word[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && written[i - 1] === word[j - 2] && written[i - 2] === word[j - 1]) row[j] = Math.min(row[j], beforeLast[j - 2] + 1)
    }
    beforeLast = last
    last = row
  }
  return { whole: last[word.length], start: Math.min(...last) }
}

/** Letras iniciais que soam igual: "iara" e "Yara", "kaed" e "Qaed". A inicial certa evita correções absurdas. */
const SOUNDS: Record<string, string> = { y: "i", k: "c", q: "c", w: "v" }
const firstSound = (word: string) => SOUNDS[word[0]] ?? word[0]

function correct({ plain }: Word, { vocabulary }: Index): Word | null {
  if (plain.length < 4 || /\d/.test(plain)) return null
  const allowed = plain.length >= 7 ? 2 : 1
  let best: { word: Word; cost: number; weight: number } | null = null
  for (const { word, weight } of vocabulary.values()) {
    if (firstSound(plain) !== firstSound(word.plain)) continue
    const { whole, start } = typos(plain, word.plain)
    const typing = plain.length >= 5 && weight >= WEIGHT.brand && start <= 1
    if (whole > allowed && !typing) continue
    const cost = whole <= allowed ? whole : start + 1.5
    if (!best || cost < best.cost || (cost === best.cost && weight > best.weight)) best = { word, cost, weight }
  }
  return best?.word ?? null
}

export interface SearchResult {
  /** Quanto cada produto encontrado responde à busca, pelo identificador. Todas as palavras precisam ser atendidas. */
  scores: ReadonlyMap<string, number>
  /** A busca com a digitação corrigida ("perfume Lattafa"); `null` se não foi preciso corrigir. */
  correction: string | null
}

export function searchProducts(products: readonly Product[], term: string): SearchResult {
  const index = indexOf(products)
  const written = wordsOf(NICKNAMES.reduce((text, [pattern, name]) => text.replace(pattern, name), term))
  let corrected = false
  const words = written.map((word) => {
    if (IGNORED.has(word.plain) || index.entries.some((entry) => wordScore(entry, word) > 0)) return word
    const right = correct(word, index)
    corrected ||= right !== null
    return right ?? word
  })
  const asked = words.filter((word) => !IGNORED.has(word.plain))

  const scores = new Map<string, number>()
  // Só pontuação não é um pedido; só "perfume" pede todos
  if (words.length > 0 || term.trim() === "") {
    for (const entry of index.entries) {
      const parts = asked.map((word) => wordScore(entry, word))
      if (parts.every((score) => score > 0)) scores.set(entry.id, parts.reduce((sum, score) => sum + score, 0))
    }
  }
  return { scores, correction: corrected && scores.size > 0 ? words.map((word) => word.written).join(" ") : null }
}

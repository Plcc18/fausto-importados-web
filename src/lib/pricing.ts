/**
 * Regra única de preço promocional da loja (T35). O "preço original" é o valor riscado ao lado do preço: só faz
 * sentido quando é maior que ele. Selo "Oferta", filtro "Promoções", carrinho e painel usam esta mesma conta.
 *
 * Campanhas nunca mudam o `price` nem o `originalPrice` cadastrados (CLAUDE.md). O preço promocional de uma campanha
 * é posto por cima só na exibição (`src/lib/campaign/prices.ts`), com o preço cadastrado como "original".
 */
interface Priced {
  price: number
  /** No formulário do painel, `""` é o campo vazio. */
  originalPrice?: number | "" | null
}

/** Type guard: depois de `isOnSale(p)`, o TypeScript sabe que `p.originalPrice` é um número. */
export function isOnSale<T extends Priced>(product: T): product is T & { originalPrice: number } {
  const { price, originalPrice } = product
  return typeof originalPrice === "number" && Number.isFinite(originalPrice) && originalPrice > price
}

/**
 * Percentual de desconto mostrado no selo do card ("-15%"): quanto o preço está abaixo do original, **arredondado
 * para baixo**, para nunca prometer mais do que a conta dá (R$ 15,50 de R$ 100 vira 15%, não 16%). Menos de 1%
 * (ou sem promoção) devolve `null`: o selo fica só "Oferta". Vale para qualquer promoção, de campanha ou cadastrada,
 * porque sai da mesma conta de `isOnSale`.
 */
export function discountPercent<T extends Priced>(product: T): number | null {
  if (!isOnSale(product)) return null
  const percent = Math.floor(((product.originalPrice - product.price) / product.originalPrice) * 100 + 1e-9)
  return percent >= 1 ? percent : null
}

/**
 * Confere o preço original digitado no painel. Vazio é válido (produto sem promoção). Mesma regra que a API valida
 * (contrato da T35): sem este aviso, a recusa chegaria só como erro genérico.
 */
export function originalPriceProblem(price: number | "", originalPrice: number | "" | null | undefined): string | null {
  // 0 sempre foi salvo como "sem preço original" (vira `null` no envio): vale como vazio
  if (originalPrice === "" || originalPrice === null || originalPrice === undefined || originalPrice === 0) return null
  if (price === "" || !Number.isFinite(originalPrice)) return null
  return originalPrice > price
    ? null
    : "O preço original aparece riscado ao lado do preço e precisa ser maior que ele. Deixe em branco se o produto não estiver em promoção."
}

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
export const formatPrice = (value: number) => currency.format(value)

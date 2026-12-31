/** O desconto de uma coleção ou de um produto dela (contrato §4.5), como o painel o edita. */
import { asObject } from "@/admin/campaigns/content/fields"
import { formatPrice } from "@/admin/campaigns/collections/productFilters"

export interface DiscountDraft {
  /** `""` = sem desconto. */
  type: "" | "PERCENT" | "FIXED"
  /** Como foi digitado; aceita vírgula. */
  value: string
}

export const NO_DISCOUNT: DiscountDraft = { type: "", value: "" }

export function discountFrom(value: unknown): DiscountDraft {
  const discount = asObject(value)
  if (!discount || (discount.type !== "PERCENT" && discount.type !== "FIXED")) return NO_DISCOUNT
  if (typeof discount.value !== "number") return { type: discount.type, value: "" }
  // R$ 50,50 volta como "50,50", e R$ 50 como "50"
  const text = Number.isInteger(discount.value) ? String(discount.value) : discount.value.toFixed(2)
  return { type: discount.type, value: text.replace(".", ",") }
}

/** O número digitado, ou `null` se não for um desconto que a API aceite. */
function parseValue({ type, value }: DiscountDraft): number | null {
  const text = value.trim().replace(",", ".")
  const number = Number(text)
  if (type === "PERCENT") return /^\d{1,2}$/.test(text) && number >= 1 && number <= 90 ? number : null
  return /^\d{1,8}(\.\d{1,2})?$/.test(text) && number > 0 ? number : null
}

export function discountInput(discount: DiscountDraft): { type: "PERCENT" | "FIXED"; value: number } | null {
  const value = discount.type && parseValue(discount)
  return discount.type && value ? { type: discount.type, value } : null
}

export function discountProblem(discount: DiscountDraft): string | null {
  if (!discount.type || parseValue(discount) !== null) return null
  return discount.type === "PERCENT"
    ? "Use uma porcentagem inteira de 1 a 90."
    : "Use um valor em reais maior que zero, com até 2 casas decimais."
}

/**
 * O preço que a loja vai mostrar, só para o admin conferir (quem vale é o da API, com a mesma conta: centavos
 * inteiros, meio centavo para cima). `null` = sem desconto, ou um desconto que não cabe no preço.
 */
export function discountedPrice(price: number, discount: DiscountDraft): number | null {
  const input = discountInput(discount)
  if (!input) return null
  const cents = Math.round(price * 100)
  const result = input.type === "PERCENT"
    ? Math.round((cents * (100 - input.value)) / 100)
    : cents - Math.round(input.value * 100)
  return result > 0 && result < cents ? result / 100 : null
}

/** `{ type, value }` da API em texto: `20%` ou `R$ 10,00`. */
export function describeDiscount(value: unknown): string | null {
  const input = discountInput(discountFrom(value))
  if (!input) return null
  return input.type === "PERCENT" ? `${input.value}%` : formatPrice(input.value)
}

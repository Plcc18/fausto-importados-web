import { createContext, useContext, useMemo } from "react"

/** Vale até a API responder (e se ela ainda não tiver a rota). O número de verdade é trocado no painel. */
export const DEFAULT_WHATSAPP: string = import.meta.env.VITE_WHATSAPP_NUMBER ?? "5585996375030"

/** DDI + DDD + número, só dígitos. */
const isWhatsapp = (value: unknown): value is string => typeof value === "string" && /^55\d{10,11}$/.test(value)

/** Confere a resposta da API ou do cache; `null` = formato inesperado. */
export function parseStoreContact(body: unknown): string | null {
  const number = (body as { whatsapp?: unknown } | null)?.whatsapp
  return isWhatsapp(number) ? number : null
}

/** Conversa com um número, com a mensagem já escrita. */
export const chatLink = (number: string, message: string) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`

/** "(85) 99999-9999", também enquanto se digita. */
export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 11)
  if (digits.length === 0) return ""
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

/** O número da loja como o cliente lê, sem o DDI. */
export const formatWhatsapp = (number: string) => maskPhone(number.slice(2))

/** Links para conversar com a loja. */
export const storeChat = (number: string) => {
  const whatsappLink = (message: string) => chatLink(number, message)
  return {
    number,
    whatsappLink,
    /** Cliente que quer mais do que há: a loja pode encomendar. */
    wantMoreLink: (names: string[]) => whatsappLink(`Olá! Quero mais unidades de ${names.join(", ")} do que há na loja. Vocês conseguem?`),
    /** Busca sem resultado: a loja pode conseguir o produto. */
    notFoundLink: (term: string) => whatsappLink(`Olá! Procurei por "${term.trim()}" na loja e não encontrei. Vocês têm ou conseguem?`),
  }
}

/** Número atual da loja, informado pelo `ShopProvider`. */
export const WhatsappContext = createContext(DEFAULT_WHATSAPP)

export function useWhatsapp() {
  const number = useContext(WhatsappContext)
  return useMemo(() => storeChat(number), [number])
}

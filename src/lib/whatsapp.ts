const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER ?? "5585996375030"

/** Conversa com a loja, com a mensagem já escrita. */
export const whatsappLink = (message: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`

/** Cliente que quer mais do que há: a loja pode encomendar. */
export const wantMoreLink = (names: string[]) => whatsappLink(`Olá! Quero mais unidades de ${names.join(", ")} do que há na loja. Vocês conseguem?`)

/** Busca sem resultado: a loja pode conseguir o produto. */
export const notFoundLink = (term: string) => whatsappLink(`Olá! Procurei por "${term.trim()}" na loja e não encontrei. Vocês têm ou conseguem?`)

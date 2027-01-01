const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER ?? "5585996375030"

/** Conversa com a loja, com a mensagem já escrita. */
export const whatsappLink = (message: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`

import { expect, it } from "vitest"
import { formatWhatsapp, parseStoreContact, storeChat } from "./whatsapp"

it("só aceita da API um número do Brasil completo", () => {
  expect(parseStoreContact({ whatsapp: "5585988887777" })).toBe("5585988887777")
  for (const body of [null, {}, { whatsapp: "" }, { whatsapp: "85988887777" }, { whatsapp: "5585988887777/x" }, { whatsapp: 5585988887777 }]) {
    expect(parseStoreContact(body)).toBeNull()
  }
})

it("mostra o número sem o DDI, celular ou fixo", () => {
  expect(formatWhatsapp("5585988887777")).toBe("(85) 98888-7777")
  expect(formatWhatsapp("558533334444")).toBe("(85) 3333-4444")
})

it("os links vão para o número informado", () => {
  const chat = storeChat("5585988887777")
  for (const link of [chat.whatsappLink("oi"), chat.wantMoreLink(["Yara"]), chat.notFoundLink("x")]) {
    expect(link.startsWith("https://wa.me/5585988887777?text=")).toBe(true)
  }
})

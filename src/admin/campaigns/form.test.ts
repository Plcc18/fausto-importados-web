import { describe, expect, it } from "vitest"
import { SENSITIVE_NOT_DONE } from "@/admin/sensitive"
import { readSaveProblem } from "./form"

const answer = (status: number, body?: unknown) =>
  new Response(body === undefined ? "<html>erro</html>" : JSON.stringify(body), { status })

describe("por que a API recusou salvar ou publicar", () => {
  it.each([
    ["desistiu do código 2FA", answer(403, { code: "reauth_required" }), SENSITIVE_NOT_DONE],
    [
      "outra operação em andamento",
      answer(409, { code: "concurrent_operation", message: "Operação concorrente em andamento. Tente novamente." }),
      "Operação concorrente em andamento. Tente novamente.",
    ],
    ["conflito sem mensagem", answer(409, { code: "campaign_conflict" }), "Outra operação ou campanha impede esta ação."],
    ["campanha excluída", answer(404, { code: "not_found" }), "Essa campanha não existe mais."],
    ["muitas tentativas", answer(429, {}), "Muitas tentativas. Aguarde alguns minutos."],
    ["erro do servidor", answer(500, {}), "O servidor não concluiu a operação. Tente novamente em instantes."],
    ["resposta que não é JSON", answer(502), "O servidor não concluiu a operação. Tente novamente em instantes."],
  ])("%s: explica e deixa tentar de novo", async (_, res, message) => {
    expect(await readSaveProblem(res)).toEqual({ message, fields: {}, others: [], stale: false })
  })

  // depois destas, o que está na tela não vale mais: salvar por cima é bloqueado até carregar a versão atual
  it.each([
    [
      "alterada por outra pessoa",
      { code: "version_conflict" },
      "A campanha foi alterada por outra operação, e nada foi salvo por cima.",
    ],
    [
      "situação mudou",
      { code: "invalid_transition", message: "Não é possível editar uma campanha encerrada." },
      "Não é possível editar uma campanha encerrada.",
    ],
    ["situação mudou, sem mensagem", { code: "invalid_transition" }, "A ação não é permitida na situação atual."],
  ])("campanha %s: marca a tela como desatualizada", async (_, body, message) => {
    expect(await readSaveProblem(answer(409, body))).toMatchObject({ message, stale: true })
  })

  it.each([
    ["validation_failed", "Há campos inválidos."],
    ["publish_requirements", "Faltam dados para publicar."],
  ])("%s: liga cada erro ao seu campo e lista todos", async (code, message) => {
    const found = await readSaveProblem(
      answer(400, {
        code,
        fields: [
          { field: "name", message: "Informe o nome." },
          { field: "name", message: "Segundo erro do mesmo campo." },
          { field: "theme.dark.primary", message: "Cor inválida." },
          { field: "collections[0].slug", message: "Identificador repetido." },
          { field: "content.topBar.text", message: "Texto longo." },
          { field: "campoNovoDaApi", message: "Regra que o painel não conhece." },
        ],
      }),
    )

    expect(found.message).toBe(message)
    expect(found.fields).toEqual({
      name: "Informe o nome.",
      "theme.dark.primary": "Cor inválida.",
      "collections[0].slug": "Identificador repetido.",
      "content.topBar.text": "Texto longo.",
    })
    // o que não tem campo na tela ainda aparece no aviso
    expect(found.others).toHaveLength(6)
    expect(found.others).toContain("Regra que o painel não conhece.")
  })
})

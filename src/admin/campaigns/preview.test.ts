import { beforeEach, describe, expect, it, vi } from "vitest"
import { API_URL } from "@/lib/api"
import { HttpError } from "@/lib/httpErrors"

const authFetch = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth", async (original) => ({ ...(await original<typeof import("@/lib/auth")>()), authFetch }))

const { fetchCampaignPreview } = await import("./preview")

const ID = "00000000-0000-4000-8000-0000000000c1"
const answer = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response

beforeEach(() => {
  authFetch.mockReset()
})

describe("fetchCampaignPreview", () => {
  it("busca a prévia autenticada, sem cache, e confere com as regras da loja", async () => {
    authFetch.mockResolvedValue(answer(200, {
      serverTime: "2026-11-28T12:00:00Z",
      nextChangeAt: null,
      campaign: { id: ID, type: null, startsAt: null, endsAt: null, updatedAt: "2026-11-28T12:00:00Z", theme: null, content: null, collections: [] },
    }))
    const signal = new AbortController().signal

    const result = await fetchCampaignPreview(ID, signal)

    expect(result).toMatchObject({ ok: true, campaign: { id: ID, type: null, theme: null } })
    expect(authFetch).toHaveBeenCalledWith(`${API_URL}/api/admin/campaigns/${ID}/preview`, expect.objectContaining({
      signal,
      cache: "no-store",
    }))
  })

  it("falha HTTP vira HttpError com o status", async () => {
    authFetch.mockResolvedValue(answer(404, { code: "not_found" }))

    await expect(fetchCampaignPreview(ID, new AbortController().signal)).rejects.toEqual(new HttpError(404))
  })

  it("corpo que não é JSON é falha de comunicação, não campanha inválida", async () => {
    authFetch.mockResolvedValue({ ok: true, status: 200, json: async () => { throw new SyntaxError("html") } } as unknown as Response)

    await expect(fetchCampaignPreview(ID, new AbortController().signal)).rejects.toBeInstanceOf(SyntaxError)
  })
})

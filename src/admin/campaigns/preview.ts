import { authFetch } from "@/lib/auth"
import { HttpError } from "@/lib/httpErrors"
import { parseCampaignPreview, type CampaignPreviewResult } from "@/lib/campaign/parse"
import { ADMIN_CAMPAIGNS_URL } from "@/admin/campaigns/api"

/**
 * Busca a prévia de uma campanha em qualquer situação (`GET /api/admin/campaigns/{id}/preview`, sem 2FA).
 * Carregado pela loja só depois de confirmar o admin (`src/lib/campaign/preview.ts`): fica no chunk do painel.
 *
 * Falha HTTP → `HttpError`; corpo que não é JSON (ex.: página do Render acordando) → `Error`, tratado como falha
 * de comunicação; campanha fora do contrato → `{ ok: false }`, com o campo recusado.
 */
export async function fetchCampaignPreview(id: string, signal: AbortSignal): Promise<CampaignPreviewResult> {
  const res = await authFetch(`${ADMIN_CAMPAIGNS_URL}/${encodeURIComponent(id)}/preview`, {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
  })
  if (!res.ok) throw new HttpError(res.status)
  return parseCampaignPreview(await res.json())
}

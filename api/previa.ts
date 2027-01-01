import { handleLinkPreview } from "../src/server/linkPreview"

// Função de borda da Vercel: prévia dos links de produto no WhatsApp e no Instagram (ver src/server/linkPreview.ts)
export const config = { runtime: "edge" }

export default function handler(request: Request): Promise<Response> {
  return handleLinkPreview(request, { API_ORIGIN: process.env.API_ORIGIN })
}

import { useState } from "react"
import { useActiveCampaign } from "@/lib/campaign/useActiveCampaign"
import { CampaignBanner } from "./CampaignBanner"
import { SearchOpener } from "./SearchOpener"

/** `onSearch` abre a busca do celular; no computador, o campo fica no cabeçalho. */
interface StoreHeroProps {
  onSearch: () => void
}

/**
 * Topo da página inicial, com o único `h1` dela. Com campanha que tenha `hero`, o banner dela (T23); sem isso (ou se a
 * imagem do banner falhar), o topo de sempre ("A arte da perfumaria").
 */
export function StoreHero({ onSearch }: StoreHeroProps) {
  // Limitação aceita (como a faixa da T22): na primeira visita, sem cache, o topo de sempre aparece e é trocado
  // pelo banner quando a API responde. Um espaço vazio à espera dela (até ~1 min no Render) seria pior, e sem
  // campanha ficaria vazio à toa; quem volta já tem o cache (T17/T20) e recebe o banner na primeira renderização.
  const hero = useActiveCampaign().campaign?.content.hero ?? null
  // Imagem que falhou: guarda quais URLs, para uma campanha nova (ou uma imagem trocada) tentar de novo
  const [failedImages, setFailedImages] = useState<string | null>(null)
  const imagesKey = hero ? `${hero.imageDesktop.url} ${hero.imageMobile?.url ?? ""}` : null

  if (hero && imagesKey !== failedImages) return <CampaignBanner hero={hero} onImageError={() => setFailedImages(imagesKey)} />
  return <DefaultHero onSearch={onSearch} />
}

/** Compacto de propósito: no celular, os produtos já aparecem na primeira tela. */
function DefaultHero({ onSearch }: StoreHeroProps) {
  return (
    <section className="bg-linear-to-b from-muted/50 to-background px-4 pt-5 text-center md:pt-12">
      <img
        src="/logo-240.webp"
        srcSet="/logo-240.webp 240w, /logo-480.webp 480w"
        sizes="(min-width: 48rem) 200px, 120px"
        width={240}
        height={140}
        alt="Fausto Importados"
        fetchPriority="high"
        className="mx-auto h-auto w-30 md:w-50"
      />
      <h1 className="mx-auto mt-3 max-w-4xl text-3xl font-light leading-tight tracking-tight text-balance md:mt-6 md:text-5xl lg:text-6xl">
        A arte da <span className="text-gold-metal pr-1 font-serif italic">perfumaria</span> ao seu alcance
      </h1>
      <p className="mx-auto mt-2 max-w-xl text-sm text-balance text-muted-foreground md:mt-4 md:text-lg">
        Perfumes importados e body splash originais, com pedido pelo WhatsApp.
      </p>
      <SearchOpener onClick={onSearch} className="mt-4 sm:mx-auto" />
    </section>
  )
}

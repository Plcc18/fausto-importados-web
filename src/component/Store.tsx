import { useEffect, useRef, useState } from "react"
import { ArrowRight } from "lucide-react"
import { Link, Navigate, useLocation } from "react-router-dom"
import { sectionElementId } from "@/lib/showcase"
import { OLD_CATALOG_HASH, productPath, ROUTES } from "@/routes"
import { Button } from "@/Shadcn-Components/ui/button"
import { CampaignCollections } from "./CampaignCollections"
import { CampaignPromoImages } from "./CampaignPromoImages"
import { CatalogCacheNotice, CatalogError, CatalogSkeleton } from "./CatalogStates"
import { HowToBuy } from "./HowToBuy"
import { ShopProductCard } from "./ShopProductCard"
import { StoreCategories } from "./StoreCategories"
import { StoreHero } from "./StoreHero"
import { useShop } from "./useShop"

/** Endereços antigos da página inicial, de quando ela tinha o catálogo inteiro. */
export function Store() {
  const location = useLocation()
  if (location.hash === OLD_CATALOG_HASH) return <Navigate to={ROUTES.perfumes} replace />
  // Link de produto de antes da página própria. O resto do endereço (de onde veio a visita) continua
  const params = new URLSearchParams(location.search)
  const sharedId = params.get("produto")
  if (sharedId) {
    params.delete("produto")
    return <Navigate to={{ pathname: productPath(sharedId), search: params.toString() }} replace />
  }
  return <HomePage />
}

/** Página inicial: topo (ou banner da campanha), categorias, as seções da campanha e da loja e "Como comprar". O catálogo fica em `/perfumes`. */
function HomePage() {
  const { status, isFromCache, refreshFailed, errorCode, retry, campaign, collections, sections, setIsSearchOpen } = useShop()

  // ── Seções abertas ("Ver todos") e o link `?colecao=` ───────────────────────
  const [expandedSections, setExpandedSections] = useState<ReadonlySet<string>>(new Set())
  const toggleSection = (slug: string) => setExpandedSections((prev) => {
    const next = new Set(prev)
    if (!next.delete(slug)) next.add(slug)
    return next
  })

  // Rolagens automáticas não podem puxar a página de quem já começou a ler (a campanha e o catálogo podem chegar
  // até ~1 min depois, com a API acordando): depois do primeiro gesto da pessoa, só o clique dela rola
  const userInteracted = useRef(false)
  useEffect(() => {
    const mark = () => { userInteracted.current = true }
    const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const
    events.forEach((event) => window.addEventListener(event, mark, { once: true, passive: true }))
    return () => events.forEach((event) => window.removeEventListener(event, mark))
  }, [])

  // `?colecao=` (botão do banner, faixa, link compartilhado) abre a seção e leva até ela. Cada navegação
  // conta, mesmo repetida (`key`). A do endereço de chegada pode só existir quando a campanha e o catálogo chegarem:
  // se a pessoa já mexeu na página até lá, não rola. Slug desconhecido: nada
  const location = useLocation()
  const [landingKey] = useState(location.key)
  const wantedSlug = new URLSearchParams(location.search).get("colecao")
  const targetSlug = [...collections, ...sections].some((c) => c.slug === wantedSlug) ? wantedSlug : null
  const visit = targetSlug ? `${location.key} ${targetSlug}` : null
  const [openedVisit, setOpenedVisit] = useState<string | null>(null)
  if (visit && targetSlug && visit !== openedVisit) {
    setOpenedVisit(visit)
    setExpandedSections((prev) => new Set(prev).add(targetSlug))
  }
  const scrolledVisit = useRef<string | null>(null)
  useEffect(() => {
    if (!visit || !targetSlug || scrolledVisit.current === visit) return
    scrolledVisit.current = visit
    if (location.key === landingKey && userInteracted.current) return
    document.getElementById(sectionElementId(targetSlug))?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [visit, targetSlug, location.key, landingKey])

  return (
    <>
      <StoreHero onSearch={() => setIsSearchOpen(true)} />
      <StoreCategories />
      <CampaignPromoImages promoImages={campaign?.content.promoImages ?? []} />
      <CampaignCollections
        collections={collections}
        sections={sections}
        expanded={expandedSections}
        onToggle={toggleSection}
        renderProduct={(product, wide) => <ShopProductCard product={product} wide={wide} />}
      />
      {status !== "success" && (
        <div className="mx-auto max-w-7xl px-4 py-10">
          {status === "loading" ? <CatalogSkeleton count={4} /> : <CatalogError code={errorCode ?? "connection"} onRetry={retry} />}
        </div>
      )}
      {status === "success" && (
        <div className="mx-auto max-w-7xl px-4 py-10 text-center md:py-14">
          {isFromCache && <CatalogCacheNotice refreshFailed={refreshFailed} onRetry={retry} />}
          <Button asChild variant="outline" size="lg" className="rounded-full">
            <Link to={ROUTES.perfumes}>
              Ver todos os perfumes
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      )}
      <HowToBuy />
    </>
  )
}

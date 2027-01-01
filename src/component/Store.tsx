import { useEffect, useRef, useState } from "react"
import { ArrowRight, Gift, Sparkles, Star } from "lucide-react"
import { Link, Navigate, useLocation } from "react-router-dom"
import { priceRangePath } from "@/lib/catalogPages"
import { hasProductInRange, type PriceRange } from "@/lib/priceRanges"
import { sectionElementId } from "@/lib/showcase"
import { OLD_CATALOG_HASH, productPath, ROUTES } from "@/routes"
import { Button } from "@/Shadcn-Components/ui/button"
import { CampaignCollections } from "./CampaignCollections"
import { CampaignPromoImages } from "./CampaignPromoImages"
import { CatalogCacheNotice, CatalogError, CatalogSkeleton } from "./CatalogStates"
import { ShopProductCard } from "./ShopProductCard"
import { StoreHero, type QuickFilter } from "./StoreHero"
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

/** Página inicial: banner, busca, atalhos e as seções da campanha e da loja. O catálogo fica em `/perfumes`. */
function HomePage() {
  const { products, status, isFromCache, refreshFailed, errorCode, retry, campaign, collections, sections, priceRanges, setIsSearchOpen } = useShop()

  // Atalho que não levaria a nada não aparece. Com o catálogo carregando, os de preço ficam
  const perfumes = products.filter((p) => !p.bodySplash)
  const byPrice = (filter: Omit<QuickFilter, "to">, range: PriceRange): QuickFilter[] =>
    products.length > 0 && !hasProductInRange(perfumes, range) ? [] : [{ ...filter, to: priceRangePath(range) }]
  const firstLaunch = sections.find((s) => s.isLaunch)
  const quickFilters: QuickFilter[] = [
    ...(firstLaunch
      ? [{ label: "Novidades", icon: Sparkles, description: "Lançamentos recentes", to: `${ROUTES.home}?colecao=${firstLaunch.slug}` }]
      : []),
    ...byPrice({ label: "Presente", icon: Gift, description: "Seleção especial" }, priceRanges.gift),
    ...byPrice({ label: "Luxo", icon: Star, description: "Exclusivos" }, priceRanges.luxury),
  ]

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

  // `?colecao=` (botão do banner, faixa, "Novidades", link compartilhado) abre a seção e leva até ela. Cada navegação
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
      <StoreHero quickFilters={quickFilters} onSearch={() => setIsSearchOpen(true)} />
      {/* Logo abaixo do banner e dos atalhos: lê como continuação do banner */}
      <CampaignPromoImages promoImages={campaign?.content.promoImages ?? []} />
      <CampaignCollections
        collections={collections}
        sections={sections}
        expanded={expandedSections}
        onToggle={toggleSection}
        renderProduct={(product, wide) => <ShopProductCard product={product} wide={wide} />}
      />
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-4 md:pb-24">
        {status === "loading" && <CatalogSkeleton count={4} />}
        {status === "error" && <CatalogError code={errorCode ?? "connection"} onRetry={retry} />}
        {status === "success" && (
          <>
            {isFromCache && <CatalogCacheNotice refreshFailed={refreshFailed} onRetry={retry} />}
            <div className="text-center">
              <Button asChild variant="outline" size="lg" className="rounded-full">
                <Link to={ROUTES.perfumes}>
                  Ver todos os perfumes
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

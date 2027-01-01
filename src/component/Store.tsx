'use client'

import { toast } from "sonner"
import { isOnSale } from "@/lib/pricing"
import { bestSellersSection, compareNewest, defaultOrder, featuredSection, launchSection, sectionElementId, sortByRanking } from "@/lib/showcase"
import { BEST_SELLERS, LAUNCHES, PRICE_RANGES, useHomeExtra } from "@/lib/homeExtras"
import { hasProductInRange, type PriceRange } from "@/lib/priceRanges"
import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from 'react'
import type { Product, CartItem } from '@/lib/types'
import { Input } from "@/Shadcn-Components/ui/input"
import {
  getCart, addToCart, updateCartQuantity, removeFromCart, clearCart, getCartCount,
} from '@/lib/store'
import { ProductCard } from './ProductCard'
import { Cart } from './Cart'
import { Favorites } from './Favorites'
import { Button } from '@/Shadcn-Components/ui/button'
import { Badge } from '@/Shadcn-Components/ui/badge'
import { Separator } from '@/Shadcn-Components/ui/separator'
import { cn } from '@/lib/utils'
import {
  Sparkles, Gift, Star, Flower2, TreePine, Citrus, Moon,
  Waves, Cherry, Cake, X, Check, ChevronDown, RotateCcw, Search,
  ArrowUpDown, ChevronLeft, ChevronRight, Leaf, Wind, Shield, Gem,
} from 'lucide-react'
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/Shadcn-Components/ui/popover'
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem,
  CommandList, CommandSeparator,
} from '@/Shadcn-Components/ui/command'
import { useCartReconciliation } from "@/lib/useCartReconciliation"
import { useDebounce } from "@/lib/useDebounce"
import { useProducts } from "@/lib/useProducts"
import { CatalogSkeleton, CatalogError, CatalogCacheNotice } from "./CatalogStates"
import { StoreHeader } from "./StoreHeader"
import { StoreHero } from "./StoreHero"
import { CampaignCollections } from "./CampaignCollections"
import { CampaignPromoImages } from "./CampaignPromoImages"
import { CampaignDecorations } from "./CampaignDecorations"
import { useLocation } from "react-router-dom"
import { activeCampaignStore, useActiveCampaign, usePreviewState } from "@/lib/campaign/useActiveCampaign"
import { applyCampaignPrices, applyCampaignPricesToCart } from "@/lib/campaign/prices"
import { campaignBadgeLabel, campaignProductIds, resolveCollections } from "@/lib/campaign/collections"

import type { Filters, GenderFilter, OlfativeFamily, QuickFilter, SortKey } from './storeTypes'

const PRODUCTS_PER_PAGE = 12
const FAVORITES_KEY = 'fausto_favorites'
const NO_FILTERS: Filters = {
  gender: 'todos', family: 'todos', concentration: 'todos',
  minPrice: '', maxPrice: '', onSale: false, bodySplash: false,
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getFavorites(): string[] {
  try { return JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]') }
  catch { return [] }
}
function saveFavorites(ids: string[]) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids))
}
function buildShareUrl(productId: string): string {
  const url = new URL(window.location.href)
  url.search = ''                          // remove filtros ativos da URL
  url.searchParams.set('produto', productId)
  return url.toString()
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export function Store() {
  const { products: catalog, status: productsStatus, isFromCache, refreshFailed, errorCode, retry: retryProducts } = useProducts()
  const [cart, setCart] = useState<CartItem[]>(getCart)

  // ── Campanha: coleções, selo e ?colecao= (T24) ──────────────────────────────
  // Os produtos das coleções vêm do catálogo já carregado (só os IDs vêm da campanha): nenhuma requisição a mais
  const { campaign } = useActiveCampaign()
  const previewing = usePreviewState().id !== null
  // Preço promocional (T43): só na exibição. `catalog` e `cart` guardam sempre o preço cadastrado, então o preço
  // normal volta sozinho quando a campanha sai do ar
  const products = useMemo(() => applyCampaignPrices(catalog, campaign), [catalog, campaign])
  const cartItems = useMemo(() => applyCampaignPricesToCart(cart, campaign), [cart, campaign])
  const collections = useMemo(() => resolveCollections(campaign, products), [campaign, products])
  // Seções fixas da loja, abaixo das da campanha
  const catalogReady = productsStatus === 'success' && !isFromCache
  const bestSellerIds = useHomeExtra(BEST_SELLERS, catalogReady)
  const launches = useHomeExtra(LAUNCHES, catalogReady)
  const priceRanges = useHomeExtra(PRICE_RANGES, catalogReady)
  const sections = useMemo(() => [
    featuredSection(products),
    bestSellersSection(products, bestSellerIds),
    ...launches.map((launch) => launchSection(products, launch)),
  ].filter((section) => section !== null), [products, bestSellerIds, launches])
  // Selo "Novo", também na vitrine
  const newIds = useMemo(() => new Set(sections.filter((s) => s.isLaunch).flatMap((s) => s.products.map((p) => p.id))), [sections])
  // Selo só nos produtos das coleções que estão de fato na tela
  const participantIds = useMemo(() => campaignProductIds(collections), [collections])
  const campaignBadge = campaign ? campaignBadgeLabel(campaign.type) : null
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [stockChangedIds, setStockChangedIds] = useState<string[]>([])
  const ackStockChanged = useCallback(() => setStockChangedIds([]), [])

  useCartReconciliation(cart, setCart, isCartOpen, setStockChangedIds)

  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [activeQuickFilter, setActiveQuickFilter] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const debouncedSearch = useDebounce(searchTerm, 300)
  // Apagar a busca vale na hora: as seções precisam já estar na tela quando a página rola até elas
  const activeSearch = searchTerm.trim() === '' ? '' : debouncedSearch.trim()

  const [sortKey, setSortKey] = useState<SortKey>('default')
  const [currentPage, setCurrentPage] = useState(1)
  const [favorites, setFavorites] = useState<string[]>(getFavorites)
  const [isFavoritesOpen, setIsFavoritesOpen] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const collectionRef = useRef<HTMLDivElement | null>(null)

  const [highlightProductId, setHighlightProductId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null
    return new URLSearchParams(window.location.search).get('produto')
  })
  // Continua valendo depois que os detalhes abrem: se a ordem mudasse aí, o card sairia da página e os fecharia
  const [sharedProductId] = useState(highlightProductId)
  const ackHighlight = useCallback(() => setHighlightProductId(null), [])

  // Destino de "Explorar fragrâncias" (página 404): /#colecao rola até a vitrine
  useEffect(() => {
    if (window.location.hash !== '#colecao') return
    const scrollToCollection = () => collectionRef.current?.scrollIntoView()
    scrollToCollection()
    // As imagens do hero ainda empurram o layout: repete quando tudo terminar de carregar
    if (document.readyState === 'complete') return
    window.addEventListener('load', scrollToCollection, { once: true })
    return () => window.removeEventListener('load', scrollToCollection)
  }, [])

  // Volta para a página 1 sempre que um filtro mudar (ajuste de estado durante a
  // renderização, evitando um efeito só para sincronizar estado interno)
  const [prevPageFilters, setPrevPageFilters] = useState({ activeSearch, filters, sortKey })
  if (
    prevPageFilters.activeSearch !== activeSearch ||
    prevPageFilters.filters !== filters ||
    prevPageFilters.sortKey !== sortKey
  ) {
    setPrevPageFilters({ activeSearch, filters, sortKey })
    setCurrentPage(1)
  }

  // ── Quick filters ────────────────────────────────────────────────────────────
  const firstLaunch = sections.find((s) => s.isLaunch)
  const quickFilters: QuickFilter[] = useMemo(() => {
    const byPrice = (id: string, label: string, icon: QuickFilter['icon'], description: string, range: PriceRange): QuickFilter[] => {
      const isActive = activeQuickFilter === id
      // Sem produto na faixa, o botão levaria a uma vitrine vazia. Com o catálogo carregando, fica
      if (!isActive && products.length > 0 && !hasProductInRange(products, range)) return []
      return [{
        id, label, icon, description,
        apply: (f) => ({ ...f, minPrice: String(range.min ?? ''), maxPrice: String(range.max ?? '') }),
        isActive: () => isActive,
      }]
    }
    return [
      // Leva até a primeira novidade, sem filtrar (ver `handleQuickFilter`); sem nenhuma, não há aonde levar
      ...(firstLaunch ? [{
        id: 'lancamentos', label: 'Novidades', icon: Sparkles, description: 'Lançamentos recentes',
        apply: (f: Filters) => f,
        isActive: () => false,
      }] : []),
      ...byPrice('presentes', 'Presente', Gift, 'Seleção especial', priceRanges.gift),
      ...byPrice('premium', 'Luxo', Star, 'Exclusivos', priceRanges.luxury),
    ]
  }, [activeQuickFilter, firstLaunch, products, priceRanges])

  const familyFilters = [
    { value: 'floral', label: 'Floral', icon: Flower2 },
    { value: 'amadeirado', label: 'Amadeirado', icon: TreePine },
    { value: 'citrico', label: 'Cítrico', icon: Citrus },
    { value: 'oriental', label: 'Oriental', icon: Moon },
    { value: 'aquatico', label: 'Aquático', icon: Waves },
    { value: 'frutado', label: 'Frutado', icon: Cherry },
    { value: 'gourmand', label: 'Gourmand', icon: Cake },
    { value: 'aromatico', label: 'Aromático', icon: Leaf },
    { value: 'fougere', label: 'Fougère', icon: Wind },
    { value: 'chipre', label: 'Chipre', icon: Shield },
    { value: 'couro', label: 'Couro', icon: Gem },
  ]

  const sortOptions: { value: SortKey; label: string }[] = [
    { value: 'default', label: 'Marca (A–Z)' },
    { value: 'price_asc', label: 'Menor preço' },
    { value: 'price_desc', label: 'Maior preço' },
    { value: 'newest', label: 'Mais recentes' },
    // Sem vendas para classificar (ou sem resposta da API), a opção não teria efeito
    ...(bestSellerIds.length > 0 ? [{ value: 'best_sellers' as const, label: 'Mais vendidos' }] : []),
  ]

  // ── Filter + Sort + Paginate ─────────────────────────────────────────────────
  const filteredProducts = useMemo(() => {
    let result = products
    if (activeSearch) {
      const term = activeSearch.toLowerCase()
      result = result.filter((p) =>
        [p.name, p.brand, p.olfactiveFamily, p.bodySplash ? 'body splash' : ''].join(' ').toLowerCase().includes(term)
      )
    }
    if (filters.gender !== 'todos') result = result.filter((p) => p.category.toLowerCase() === filters.gender)
    if (filters.family !== 'todos') {
      result = result.filter((p) =>
        p.olfactiveFamily ? p.olfactiveFamily.toLowerCase().split(',').includes(filters.family.toLowerCase()) : false
      )
    }
    if (filters.concentration !== 'todos') result = result.filter((p) => p.concentration === filters.concentration)
    const min = filters.minPrice !== '' ? Number(filters.minPrice) : 0
    const max = filters.maxPrice !== '' ? Number(filters.maxPrice) : Infinity
    result = result.filter((p) => p.price >= min && p.price <= max)
    if (filters.onSale) result = result.filter(isOnSale)
    if (filters.bodySplash) result = result.filter((p) => p.bodySplash)
    result = defaultOrder(result, sharedProductId)
    if (sortKey === 'price_asc') result.sort((a, b) => a.price - b.price)
    else if (sortKey === 'price_desc') result.sort((a, b) => b.price - a.price)
    else if (sortKey === 'newest') result.sort(compareNewest)
    else if (sortKey === 'best_sellers') result = sortByRanking(result, bestSellerIds)
    return result
  }, [products, filters, activeSearch, sortKey, sharedProductId, bestSellerIds])

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedProducts = useMemo(
    () => filteredProducts.slice((safePage - 1) * PRODUCTS_PER_PAGE, safePage * PRODUCTS_PER_PAGE),
    [filteredProducts, safePage]
  )

  // ── Favoritos ────────────────────────────────────────────────────────────────
  const toggleFavorite = useCallback((productId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
      saveFavorites(next)
      return next
    })
  }, [])

  // O favoritado por último primeiro. Produto que saiu do catálogo não aparece nem conta
  const favoriteProducts = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]))
    return [...favorites].reverse().flatMap((id) => byId.get(id) ?? [])
  }, [favorites, products])

  // ── Compartilhar — funciona no desktop (clipboard) e mobile (share nativo) ──
  const handleShare = useCallback(async (productId: string) => {
    const url = buildShareUrl(productId)

    // navigator.share é confiável apenas em mobile.
    // No desktop Chrome/Firefox mostra erro "Não foi possível compartilhar".
    const isMobile = /Mobi|Android|iPhone|iPad|IEMobile|Opera Mini/i.test(navigator.userAgent)

    if (isMobile && navigator.share) {
      try {
        await navigator.share({ url, title: 'Fausto Importados' })
        return
      } catch {
        // Usuário cancelou — não fazer nada
        return
      }
    }

    // Desktop: sempre copia o link direto para a área de transferência
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Fallback para HTTP ou navegadores antigos sem clipboard API
      const input = document.createElement('input')
      input.value = url
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.focus()
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
    }
    setCopiedId(productId)
    setTimeout(() => setCopiedId(null), 2000)
  }, [])

  // ── Cart handlers ────────────────────────────────────────────────────────────
  const addProduct = (product: Product, quantity = 1) => {
    const registered = catalog.find((p) => p.id === product.id) ?? product // com o preço cadastrado, não o da campanha
    for (let i = 0; i < quantity; i++) addToCart(registered)
    setCart(getCart())
  }
  const handleAddToCart = (product: Product, quantity = 1) => {
    addProduct(product, quantity)
    toast.success(quantity > 1 ? `${quantity}× ${product.name} adicionados ao carrinho` : `${product.name} adicionado ao carrinho`, {
      id: "cart-add", // vários toques seguidos atualizam o mesmo aviso, sem empilhar
      action: { label: "Ver carrinho", onClick: () => setIsCartOpen(true) },
    })
  }
  /** A API recusou o pedido porque o total mudou: busca de novo a campanha e o catálogo (o carrinho, ao fechar). */
  const handlePriceChanged = () => { activeCampaignStore.refresh(); retryProducts() }
  const handleUpdateQuantity = (productId: string, quantity: number) => {
    updateCartQuantity(productId, quantity); setCart(getCart())
  }
  const handleRemoveFromCart = (productId: string) => { removeFromCart(productId); setCart(getCart()) }
  const handleClearCart = () => { clearCart(); setCart([]) }
  const cartCount = getCartCount(cart)

  // ── Misc ────────────────────────────────────────────────────────────────────
  const resetFilters = useCallback(() => {
    setFilters(NO_FILTERS)
    setActiveQuickFilter(null)
    setSearchTerm('')
    setSortKey('default')
  }, [])

  const handleQuickFilter = (filter: QuickFilter) => {
    if (filter.id === 'lancamentos') {
      resetFilters() // com filtro ligado as seções somem
      if (firstLaunch) scrollToSection(firstLaunch.slug)
      return
    }
    if (activeQuickFilter === filter.id) { resetFilters() }
    else { setActiveQuickFilter(filter.id); setFilters((prev) => filter.apply(prev)) }
    scrollToCollection()
  }

  // Menu e vitrine só oferecem "Body Splash" quando há algum (ou para desligar o filtro, se o último saiu do catálogo)
  const showBodySplash = filters.bodySplash || products.some((p) => p.bodySplash)
  const toggleBodySplash = () => { setFilters((prev) => ({ ...prev, bodySplash: !prev.bodySplash })); setActiveQuickFilter(null) }
  const priceLabel = `R$ ${filters.minPrice || '0'} — R$ ${filters.maxPrice || '∞'}`.replaceAll('.', ',')

  const hasActiveFilters = useMemo(() =>
    filters.gender !== 'todos' || filters.family !== 'todos' || filters.concentration !== 'todos'
    || filters.minPrice !== '' || filters.maxPrice !== '' || filters.onSale || filters.bodySplash,
    [filters])

  // No quadro seguinte: o clique pode ter escondido ou mostrado as seções, o que muda a posição do destino
  const scrollToCollection = () => {
    requestAnimationFrame(() => collectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const scrollToSection = (slug: string) => {
    requestAnimationFrame(() => document.getElementById(sectionElementId(slug))?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  // Filtrando ou buscando, só o resultado: as seções somem, para nenhum produto aparecer repetido. A vitrine fica
  // parada na tela de quem já está nela (escrevendo na busca, por exemplo). `hidden` direto no elemento, para medir
  // antes e depois na mesma passada
  const hideSections = hasActiveFilters || activeSearch !== ''
  const sectionsRef = useRef<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    const element = sectionsRef.current
    const shelf = collectionRef.current
    if (!element || !shelf || element.hidden === hideSections) return
    const before = shelf.getBoundingClientRect().top
    element.hidden = hideSections
    if (before < window.innerHeight) window.scrollBy({ top: shelf.getBoundingClientRect().top - before, behavior: 'instant' })
  }, [hideSections])

  // Sai dos resultados: tira filtros e busca e mostra as seções, que voltam acima da vitrine
  const backToFullStore = () => {
    resetFilters()
    requestAnimationFrame(() => sectionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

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
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
    events.forEach((event) => window.addEventListener(event, mark, { once: true, passive: true }))
    return () => events.forEach((event) => window.removeEventListener(event, mark))
  }, [])

  // `?colecao=` (botão do banner, faixa, link compartilhado) abre a seção e leva até ela, sem filtrar a vitrine. Cada
  // navegação conta, mesmo repetida (`key`). A do endereço de chegada pode só existir quando a campanha e o catálogo
  // chegarem: se a pessoa já mexeu na página até lá, não rola nem mexe nos filtros dela. Slug desconhecido: nada
  const location = useLocation()
  const [landingKey] = useState(location.key)
  const wantedSlug = new URLSearchParams(location.search).get('colecao')
  const targetSlug = [...collections, ...sections].some((c) => c.slug === wantedSlug) ? wantedSlug : null
  const visit = targetSlug ? `${location.key} ${targetSlug}` : null
  const [openedVisit, setOpenedVisit] = useState<string | null>(null)
  if (visit && targetSlug && visit !== openedVisit) {
    setOpenedVisit(visit)
    setExpandedSections((prev) => new Set(prev).add(targetSlug))
    if (location.key !== landingKey) resetFilters()
  }
  const scrolledVisit = useRef<string | null>(null)
  useEffect(() => {
    if (!visit || !targetSlug || scrolledVisit.current === visit) return
    scrolledVisit.current = visit
    if (location.key === landingKey && userInteracted.current) return
    document.getElementById(sectionElementId(targetSlug))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [visit, targetSlug, location.key, landingKey])

  // Com `/#colecao`, as seções da campanha podem aparecer acima da vitrine depois da rolagem inicial: rola de
  // novo uma vez, se a pessoa ainda não mexeu na página
  const hasCampaignSections = collections.length > 0 || (campaign?.content.promoImages.length ?? 0) > 0
  const sectionsScrollDone = useRef(false)
  useEffect(() => {
    if (!hasCampaignSections || sectionsScrollDone.current) return
    sectionsScrollDone.current = true
    if (window.location.hash === '#colecao' && !userInteracted.current) collectionRef.current?.scrollIntoView()
  }, [hasCampaignSections])

  const paginationPages = useMemo(() => {
    const pages: (number | '...')[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (safePage > 3) pages.push('...')
      for (let i = Math.max(2, safePage - 1); i <= Math.min(totalPages - 1, safePage + 1); i++) pages.push(i)
      if (safePage < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }, [totalPages, safePage])

  // Skeleton enquanto não há dados. Com cache ainda não confirmado pela API, um
  // resultado vazio pode ser só dado velho: nunca vira "Nenhuma fragrância
  // encontrada" (essa mensagem só vale após a API responder) — fica carregando,
  // ou em erro se a atualização falhou.
  const emptyFromUnconfirmedCache = productsStatus === 'success' && isFromCache && filteredProducts.length === 0
  const showCatalogSkeleton = productsStatus === 'loading' || (emptyFromUnconfirmedCache && !refreshFailed)
  const showCatalogError = productsStatus === 'error' || (emptyFromUnconfirmedCache && refreshFailed)

  const from = (safePage - 1) * PRODUCTS_PER_PAGE + 1
  const to = Math.min(safePage * PRODUCTS_PER_PAGE, filteredProducts.length)

  return (
    <div className="min-h-screen bg-background">
      {/* Enfeites da campanha (T25): por cima da loja, sem receber cliques; só na página da loja */}
      <CampaignDecorations decorations={campaign?.content.decorations ?? []} />
      <StoreHeader
        gender={filters.gender}
        onSale={filters.onSale}
        bodySplash={showBodySplash ? filters.bodySplash : null}
        favoritesCount={productsStatus === 'success' ? favoriteProducts.length : favorites.length}
        cartCount={cartCount}
        onSelectGender={(g) => { setFilters((prev) => ({ ...prev, gender: g })); setActiveQuickFilter(null); scrollToCollection() }}
        onToggleSale={() => { setFilters((prev) => ({ ...prev, onSale: !prev.onSale })); setActiveQuickFilter(null); scrollToCollection() }}
        onToggleBodySplash={() => { toggleBodySplash(); scrollToCollection() }}
        onOpenFavorites={() => setIsFavoritesOpen(true)}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <StoreHero
        quickFilters={quickFilters}
        activeQuickFilterId={activeQuickFilter}
        onQuickFilter={handleQuickFilter}
      />

      {/* Logo abaixo do banner e dos filtros rápidos: lê como continuação do banner */}
      <CampaignPromoImages promoImages={campaign?.content.promoImages ?? []} />
      <div ref={sectionsRef} className="scroll-mt-16 md:scroll-mt-10">
        <CampaignCollections
          collections={collections}
          sections={sections}
          expanded={expandedSections}
          onToggle={toggleSection}
          renderProduct={(product, wide) => (
            <ProductCard
              product={product}
              wide={wide}
              isNew={newIds.has(product.id)}
              onAddToCart={handleAddToCart}
              isFavorite={favorites.includes(product.id)}
              onToggleFavorite={toggleFavorite}
              onShare={handleShare}
              copiedId={copiedId}
              campaignBadge={participantIds.has(product.id) ? campaignBadge : null}
            />
          )}
        />
      </div>

      {/* ── Products Section ── */}
      {/* scroll-mt: ao rolar até aqui, o título não pode parar atrás do cabeçalho fixo (que cresce com a faixa) */}
      <section id="colecao" ref={collectionRef} className="scroll-mt-16 px-4 py-16 md:scroll-mt-10 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 flex flex-col gap-8">
            <div>
              {/* O botão divide a linha com o título, e a busca longa é cortada: nada aqui empurra o campo de quem digita */}
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-3xl font-light tracking-tight text-foreground md:text-4xl">
                  {hideSections ? 'Resultados' : 'Nossa Coleção'}
                </h2>
                {hideSections && (
                  <Button variant="outline" size="sm" className="shrink-0 gap-2" aria-label="Voltar à loja completa" onClick={backToFullStore}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Voltar à loja<span className="hidden sm:inline"> completa</span></span>
                  </Button>
                )}
              </div>
              <p className={cn('mt-2 min-h-6 text-muted-foreground', activeSearch && 'truncate')}>
                {productsStatus === 'success' && (<>
                  {filteredProducts.length} fragrância{filteredProducts.length !== 1 ? 's' : ''}{' '}
                  {activeSearch ? `para “${activeSearch}”` : `selecionada${filteredProducts.length !== 1 ? 's' : ''}`}
                  {totalPages > 1 && ` · página ${safePage} de ${totalPages}`}
                </>)}
              </p>
            </div>

            {/* Search + Sort + Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-80">
                <Input type="text" placeholder="Buscar por marca, nome ou família" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9 pr-8 rounded-2xl text-ellipsis" />
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none"><Search className="h-4 w-4 text-muted-foreground" /></div>
                {searchTerm && (
                  <button type="button" onClick={() => setSearchTerm('')} className="absolute inset-y-1 right-1 flex items-center justify-center w-7 h-7 rounded-full bg-muted hover:bg-muted/80">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <Popover>
                <PopoverTrigger asChild>
                  <button className={cn('flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all', sortKey !== 'default' ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-transparent text-foreground hover:border-primary/50')}>
                    <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
                    {sortOptions.find((s) => s.value === sortKey)?.label ?? 'Ordenar'}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-44 p-1.5" align="start">
                  {sortOptions.map((opt) => (
                    <button key={opt.value} onClick={() => setSortKey(opt.value)}
                      className={cn('w-full rounded-lg px-3 py-2 text-left text-sm transition-colors flex items-center gap-2', sortKey === opt.value ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                      {sortKey === opt.value && <Check className="h-3.5 w-3.5 shrink-0" />}
                      {opt.label}
                    </button>
                  ))}
                </PopoverContent>
              </Popover>

              {showBodySplash && (
                <button aria-pressed={filters.bodySplash} onClick={toggleBodySplash}
                  className={cn('rounded-full border px-4 py-2 text-sm transition-all', filters.bodySplash ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-transparent text-foreground hover:border-primary/50')}>
                  Body Splash
                </button>
              )}

              <Popover>
                <PopoverTrigger asChild>
                  <button className={cn('flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all', filters.gender !== 'todos' ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-transparent text-foreground hover:border-primary/50')}>
                    {filters.gender === 'todos' ? 'Gênero' : filters.gender.charAt(0).toUpperCase() + filters.gender.slice(1)}
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-44 p-1.5" align="start">
                  <Command><CommandList><CommandGroup>
                    {[{ value: 'todos', label: 'Todos' }, { value: 'feminino', label: 'Feminino' }, { value: 'masculino', label: 'Masculino' }, { value: 'unissex', label: 'Unissex' }].map((option) => (
                      <CommandItem key={option.value} onSelect={() => { setFilters((prev) => ({ ...prev, gender: option.value as GenderFilter })); setActiveQuickFilter(null) }} className="gap-2 rounded-lg">
                        <Check className={cn('h-4 w-4', filters.gender === option.value ? 'opacity-100' : 'opacity-0')} />
                        {option.label}
                      </CommandItem>
                    ))}
                  </CommandGroup></CommandList></Command>
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <button className={cn('flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all', filters.family !== 'todos' ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-transparent text-foreground hover:border-primary/50')}>
                    {filters.family === 'todos' ? 'Família Olfativa' : familyFilters.find((f) => f.value === filters.family)?.label}
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-52 p-1.5" align="start">
                  <Command>
                    <CommandInput placeholder="Buscar..." className="h-9" />
                    <CommandList>
                      <CommandEmpty>Nenhuma encontrada.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem onSelect={() => { setFilters((prev) => ({ ...prev, family: 'todos' })); setActiveQuickFilter(null) }} className="gap-2 rounded-lg">
                          <Check className={cn('h-4 w-4', filters.family === 'todos' ? 'opacity-100' : 'opacity-0')} />
                          Todas as famílias
                        </CommandItem>
                        <CommandSeparator className="my-1" />
                        {familyFilters.map((family) => {
                          const Icon = family.icon
                          return (
                            <CommandItem key={family.value} onSelect={() => { setFilters((prev) => ({ ...prev, family: family.value as OlfativeFamily })); setActiveQuickFilter(null) }} className="gap-2 rounded-lg">
                              <Check className={cn('h-4 w-4', filters.family === family.value ? 'opacity-100' : 'opacity-0')} />
                              <Icon className="h-4 w-4 text-muted-foreground" />
                              {family.label}
                            </CommandItem>
                          )
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <button className={cn('flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all', filters.minPrice !== '' || filters.maxPrice !== '' ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-transparent text-foreground hover:border-primary/50')}>
                    {filters.minPrice === '' && filters.maxPrice === '' ? 'Preço' : priceLabel}
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-4" align="start">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Faixa de Preço</span>
                      <button className="text-xs text-muted-foreground hover:text-foreground transition-colors" onClick={() => { setFilters((prev) => ({ ...prev, minPrice: '', maxPrice: '' })); setActiveQuickFilter(null) }}>Limpar</button>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <label className="text-xs text-muted-foreground mb-1 block">Mínimo</label>
                        <input type="number" placeholder="0" value={filters.minPrice} onChange={(e) => { setFilters((prev) => ({ ...prev, minPrice: e.target.value })); setActiveQuickFilter(null) }} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                      </div>
                      <span className="text-muted-foreground mt-5">—</span>
                      <div className="flex-1">
                        <label className="text-xs text-muted-foreground mb-1 block">Máximo</label>
                        <input type="number" placeholder="∞" value={filters.maxPrice} onChange={(e) => { setFilters((prev) => ({ ...prev, maxPrice: e.target.value })); setActiveQuickFilter(null) }} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                      </div>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            {/* Active Filter Tags */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2">
                {filters.bodySplash && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">Body Splash<button aria-label="Tirar o filtro Body Splash" onClick={() => setFilters((prev) => ({ ...prev, bodySplash: false }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
                {filters.gender !== 'todos' && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">{filters.gender.charAt(0).toUpperCase() + filters.gender.slice(1)}<button onClick={() => setFilters((prev) => ({ ...prev, gender: 'todos' }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
                {filters.family !== 'todos' && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">{familyFilters.find((f) => f.value === filters.family)?.label}<button onClick={() => setFilters((prev) => ({ ...prev, family: 'todos' }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
                {filters.onSale && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">Promoções<button onClick={() => setFilters((prev) => ({ ...prev, onSale: false }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
                {(filters.minPrice !== '' || filters.maxPrice !== '') && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">{priceLabel}<button onClick={() => setFilters((prev) => ({ ...prev, minPrice: '', maxPrice: '' }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
              </div>
            )}
          </div>

          {/* Grid */}
          {showCatalogSkeleton ? (
            <CatalogSkeleton count={PRODUCTS_PER_PAGE} />
          ) : showCatalogError ? (
            <CatalogError code={errorCode ?? 'connection'} onRetry={retryProducts} />
          ) : paginatedProducts.length > 0 ? (
            <>
              {isFromCache && <CatalogCacheNotice refreshFailed={refreshFailed} onRetry={retryProducts} />}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {paginatedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={handleAddToCart}
                    isFavorite={favorites.includes(product.id)}
                    onToggleFavorite={toggleFavorite}
                    onShare={handleShare}
                    copiedId={copiedId}
                    highlight={highlightProductId === product.id}
                    onHighlightAck={ackHighlight}
                    isNew={newIds.has(product.id)}
                    campaignBadge={participantIds.has(product.id) ? campaignBadge : null}
                  />
                ))}
              </div>

              {/* Paginação */}
              {totalPages > 1 && (
                <div className="mt-12 flex flex-col items-center gap-3">
                  <p className="text-xs text-muted-foreground">Exibindo {from}–{to} de {filteredProducts.length} produtos</p>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => { setCurrentPage((p) => Math.max(p - 1, 1)); scrollToCollection() }} disabled={safePage === 1}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    {paginationPages.map((p, i) =>
                      p === '...' ? (
                        <span key={`e-${i}`} className="px-1 text-xs text-muted-foreground">…</span>
                      ) : (
                        <Button key={p} variant={p === safePage ? 'default' : 'ghost'} size="icon" className="text-xs" onClick={() => { setCurrentPage(p as number); scrollToCollection() }}>{p}</Button>
                      )
                    )}
                    <Button variant="ghost" size="icon" onClick={() => { setCurrentPage((p) => Math.min(p + 1, totalPages)); scrollToCollection() }} disabled={safePage === totalPages}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted/50">
                <Sparkles className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-medium">Nenhuma fragrância encontrada</h3>
              <p className="mt-2 max-w-sm text-muted-foreground">Ajuste os filtros para descobrir perfumes que combinam com você.</p>
              <Button variant="outline" className="mt-8 rounded-full bg-transparent px-6" onClick={resetFilters}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Remover filtros
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border bg-linear-to-b from-background to-muted/30 px-4 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-12 grid-cols-2 lg:grid-cols-4 lg:gap-8">
            <div className="col-span-2 lg:col-span-1">
              <a href="/"><span className="font-serif text-2xl font-medium tracking-tight">Fausto</span><span className="block text-[10px] uppercase tracking-[0.35em] text-muted-foreground mt-0.5">Importados</span></a>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">Curadoria de fragrâncias importadas 100% originais. Autenticidade garantida desde 2024.</p>
              <div className="mt-6 flex gap-3">
                <a href="https://www.instagram.com/faustoimportados/" className="flex h-9 w-9 items-center justify-center rounded-full border border-border transition-colors hover:bg-muted" target="_blank" rel="noopener noreferrer" title="Instagram">
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" /></svg>
                </a>
                <a href="https://wa.me/5585996375030" className="flex h-9 w-9 items-center justify-center rounded-full border border-border transition-colors hover:bg-muted" target="_blank" rel="noopener noreferrer" title="WhatsApp">
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.52 3.48A11.75 11.75 0 0012.01 0C5.39 0 .01 5.38 0 12c0 2.11.55 4.17 1.6 5.99L0 24l6.18-1.62A11.93 11.93 0 0012.01 24c6.62 0 12-5.38 12-12 0-3.2-1.25-6.21-3.49-8.52zM12 21.82c-1.85 0-3.66-.5-5.23-1.45l-.37-.22-3.67.96.98-3.58-.24-.37A9.77 9.77 0 012.2 12C2.2 6.6 6.6 2.2 12 2.2c2.62 0 5.09 1.02 6.95 2.88A9.77 9.77 0 0121.8 12c0 5.4-4.4 9.82-9.8 9.82zm5.39-7.36c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.46-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.48-.5-.67-.51-.17-.01-.37-.01-.57-.01-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.11 3.22 5.12 4.52.72.31 1.28.5 1.72.64.72.23 1.37.2 1.88.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z" /></svg>
                </a>
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold uppercase tracking-wider">Navegue</h4>
              <nav className="mt-6 flex flex-col gap-3 text-sm text-muted-foreground">
                {(['feminino', 'masculino', 'unissex'] as GenderFilter[]).map((g) => (
                  <button key={g} onClick={() => { setFilters((prev) => ({ ...prev, gender: g })); setActiveQuickFilter(null); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="text-left capitalize transition-colors hover:text-foreground">{g}</button>
                ))}
              </nav>
            </div>
            <div>
              <h4 className="text-sm font-semibold uppercase tracking-wider">Atendimento</h4>
              <div className="mt-6 space-y-4 text-sm">
                <div><p className="font-medium">WhatsApp</p><a href="https://wa.me/5585996375030" target="_blank" className="text-muted-foreground">(85) 99637-5030</a></div>
                <div><p className="font-medium">Horário</p><p className="text-muted-foreground">Seg - Dom: 7h às 22h</p></div>
              </div>
            </div>
          </div>
          <Separator className="my-12" />
          <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
            <p className="text-xs text-muted-foreground">© 2026 Fausto Importados. Todos os direitos reservados.</p>
            <div className="flex items-center gap-6 text-xs text-muted-foreground">
              <a href="/termos" className="transition-colors hover:text-foreground">Termos de Uso</a>
              <a href="/privacidade" className="transition-colors hover:text-foreground">Privacidade</a>
              <a href="/cookies" className="transition-colors hover:text-foreground">Cookies</a>
            </div>
          </div>
        </div>
      </footer>

      <Favorites
        isOpen={isFavoritesOpen}
        onClose={() => setIsFavoritesOpen(false)}
        products={favoriteProducts}
        // sem o aviso flutuante: ele cobriria o "Ver carrinho" da lateral, e o próprio botão já confirma
        onAddToCart={addProduct}
        onRemove={toggleFavorite}
        cartCount={cartCount}
        onOpenCart={() => { setIsFavoritesOpen(false); setIsCartOpen(true) }}
      />
      <Cart
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onRemove={handleRemoveFromCart}
        onClear={handleClearCart}
        onPriceChanged={handlePriceChanged}
        previewing={previewing}
        stockChangedIds={stockChangedIds}
        onStockChangedAck={ackStockChanged}
      />
    </div>
  )
}
'use client'

import { isOnSale } from "@/lib/pricing"
import { compareNewest, defaultOrder, sectionElementId, sortByRanking } from "@/lib/showcase"
import { hasProductInRange, type PriceRange } from "@/lib/priceRanges"
import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from 'react'
import { Input } from "@/Shadcn-Components/ui/input"
import { ShopProductCard } from './ShopProductCard'
import { StoreFooter } from './StoreFooter'
import { useShop } from './useShop'
import { Button } from '@/Shadcn-Components/ui/button'
import { Badge } from '@/Shadcn-Components/ui/badge'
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
import { useDebounce } from "@/lib/useDebounce"
import { CatalogSkeleton, CatalogError, CatalogCacheNotice } from "./CatalogStates"
import { StoreHeader } from "./StoreHeader"
import { StoreHero } from "./StoreHero"
import { CampaignCollections } from "./CampaignCollections"
import { CampaignPromoImages } from "./CampaignPromoImages"
import { CampaignDecorations } from "./CampaignDecorations"
import { useLocation } from "react-router-dom"

import type { Filters, GenderFilter, OlfativeFamily, QuickFilter, SortKey } from './storeTypes'

const PRODUCTS_PER_PAGE = 12
const NO_FILTERS: Filters = {
  gender: 'todos', family: 'todos', concentration: 'todos',
  minPrice: '', maxPrice: '', onSale: false, bodySplash: false,
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export function Store() {
  const {
    products, status: productsStatus, isFromCache, refreshFailed, errorCode, retry: retryProducts,
    campaign, collections, sections, bestSellerIds, priceRanges,
    favorites, favoriteProducts, setIsFavoritesOpen, cartCount, setIsCartOpen,
  } = useShop()

  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [activeQuickFilter, setActiveQuickFilter] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const debouncedSearch = useDebounce(searchTerm, 300)
  // Apagar a busca vale na hora: as seções precisam já estar na tela quando a página rola até elas
  const activeSearch = searchTerm.trim() === '' ? '' : debouncedSearch.trim()

  const [sortKey, setSortKey] = useState<SortKey>('default')
  const [currentPage, setCurrentPage] = useState(1)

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
          renderProduct={(product, wide) => <ShopProductCard product={product} wide={wide} />}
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
                  <button type="button" aria-label="Limpar a busca" onClick={() => setSearchTerm('')} className="absolute inset-y-1 right-1 flex items-center justify-center w-7 h-7 rounded-full bg-muted hover:bg-muted/80">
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
                {filters.gender !== 'todos' && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">{filters.gender.charAt(0).toUpperCase() + filters.gender.slice(1)}<button aria-label="Tirar o filtro gênero" onClick={() => setFilters((prev) => ({ ...prev, gender: 'todos' }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
                {filters.family !== 'todos' && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">{familyFilters.find((f) => f.value === filters.family)?.label}<button aria-label="Tirar o filtro família olfativa" onClick={() => setFilters((prev) => ({ ...prev, family: 'todos' }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
                {filters.onSale && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">Promoções<button aria-label="Tirar o filtro Promoções" onClick={() => setFilters((prev) => ({ ...prev, onSale: false }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
                {(filters.minPrice !== '' || filters.maxPrice !== '') && <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">{priceLabel}<button aria-label="Tirar o filtro preço" onClick={() => setFilters((prev) => ({ ...prev, minPrice: '', maxPrice: '' }))} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button></Badge>}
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
                  <ShopProductCard
                    key={product.id}
                    product={product}
                    highlight={highlightProductId === product.id}
                    onHighlightAck={ackHighlight}
                  />
                ))}
              </div>

              {/* Paginação */}
              {totalPages > 1 && (
                <div className="mt-12 flex flex-col items-center gap-3">
                  <p className="text-xs text-muted-foreground">Exibindo {from}–{to} de {filteredProducts.length} produtos</p>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" aria-label="Página anterior" onClick={() => { setCurrentPage((p) => Math.max(p - 1, 1)); scrollToCollection() }} disabled={safePage === 1}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    {paginationPages.map((p, i) =>
                      p === '...' ? (
                        <span key={`e-${i}`} className="px-1 text-xs text-muted-foreground">…</span>
                      ) : (
                        <Button key={p} variant={p === safePage ? 'default' : 'ghost'} size="icon" className="text-xs" onClick={() => { setCurrentPage(p as number); scrollToCollection() }}>{p}</Button>
                      )
                    )}
                    <Button variant="ghost" size="icon" aria-label="Próxima página" onClick={() => { setCurrentPage((p) => Math.min(p + 1, totalPages)); scrollToCollection() }} disabled={safePage === totalPages}>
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

      <StoreFooter onSelectGender={(g) => { setFilters((prev) => ({ ...prev, gender: g })); setActiveQuickFilter(null); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
    </div>
  )
}
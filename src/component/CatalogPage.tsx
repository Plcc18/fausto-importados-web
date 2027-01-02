import { useMemo } from "react"
import { ArrowRight, MessageCircle, RotateCcw, Search, Sparkles, X } from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import {
  BATCH_SIZE, catalogTitle, changeParams, hasFilters, NO_FILTERS, pageProducts, readView, selectProducts, suggestsUnisex,
  type CatalogPageId, type CatalogParamChanges, type CatalogView,
} from "@/lib/catalogPages"
import { hasProductInRange } from "@/lib/priceRanges"
import { searchProducts } from "@/lib/productSearch"
import { sortProducts } from "@/lib/showcase"
import { usePageTitle } from "@/lib/usePageTitle"
import { useWhatsapp } from "@/lib/whatsapp"
import type { Product } from "@/lib/types"
import { ROUTES } from "@/routes"
import { Button } from "@/Shadcn-Components/ui/button"
import { Input } from "@/Shadcn-Components/ui/input"
import { Breadcrumb } from "./Breadcrumb"
import { ActiveFilterTags, CatalogFilters } from "./CatalogFilters"
import { CatalogCacheNotice, CatalogError, CatalogSkeleton } from "./CatalogStates"
import { FROM_TOP } from "@/lib/fromTop"
import { SEARCH_PLACEHOLDER } from "./searchText"
import { SearchOpener } from "./SearchOpener"
import { ShopProductCard } from "./ShopProductCard"
import { useShop } from "./useShop"
import { useUrlText } from "./useUrlText"

/** Quantos unissex o bloco mostra antes do link para todos. */
const UNISEX_PREVIEW_SIZE = 8
const GRID = "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4"

/** Página de produtos da loja. Filtros, ordenação, busca e quantos produtos já foram mostrados ficam no endereço. */
export function CatalogPage({ page }: { page: CatalogPageId }) {
  const { products, status, isFromCache, refreshFailed, errorCode, retry, bestSellerIds, priceRanges, setIsSearchOpen } = useShop()
  const [params, setParams] = useSearchParams()
  const view = useMemo(() => readView(params, page), [params, page])
  const title = catalogTitle(page, view)
  usePageTitle(title)

  const change = (changes: CatalogParamChanges, typing = false) => setParams(changeParams(params, changes), { replace: typing })
  // `replace`: o "voltar" sai da lista, em vez de desfazer cada "Mostrar mais"
  const showMore = () => setParams(changeParams(params, { mostrar: String(view.limit + BATCH_SIZE) }), { replace: true })

  const available = useMemo(() => pageProducts(products, page), [products, page])
  // Faixa do painel sem nenhum perfume não vira atalho
  const priceShortcuts = page !== "perfumes" ? [] : [
    { label: "Presente", range: priceRanges.gift },
    { label: "Luxo", range: priceRanges.luxury },
  ].filter(({ range }) => (range.min !== null || range.max !== null) && hasProductInRange(available, range))
  const results = useMemo(() => selectProducts(products, page, view, bestSellerIds), [products, page, view, bestSellerIds])
  const unisex = useMemo(
    () => (suggestsUnisex(page, view) ? selectProducts(products, page, { ...view, gender: "unissex" }, bestSellerIds) : []),
    [products, page, view, bestSellerIds],
  )
  const correction = useMemo(() => (view.search ? searchProducts(products, view.search).correction : null), [products, view.search])
  const shown = results.slice(0, view.limit)

  // Vazio com cache ainda não confirmado pela API pode ser só dado velho: nunca vira "nada encontrado"
  const emptyFromCache = status === "success" && isFromCache && results.length === 0
  const isLoading = status === "loading" || (emptyFromCache && !refreshFailed)
  const hasFailed = status === "error" || (emptyFromCache && refreshFailed)

  return (
    <section className="mx-auto max-w-7xl px-4 pb-10 pt-2 md:pb-16 md:pt-4">
      <Breadcrumb current={page === "search" ? "Busca" : title} />
      <div className="mb-10 mt-3 md:mt-5 flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-foreground wrap-anywhere md:text-4xl">{title}</h1>
          <p className="mt-2 min-h-6 text-muted-foreground">
            {status === "success" && !isLoading && !hasFailed && (<>
              {results.length} {results.length === 1 ? "fragrância" : "fragrâncias"}
            </>)}
          </p>
          {correction && <p role="status" className="mt-1 wrap-anywhere">Mostrando resultados para <strong className="font-medium">{correction}</strong></p>}
        </div>
        {/* No computador, o campo fica no cabeçalho */}
        {page === "search"
          ? <SearchField value={params.get("q") ?? ""} onChange={(q) => change({ q }, true)} />
          : <SearchOpener onClick={() => setIsSearchOpen(true)} />}
        <CatalogFilters
          page={page}
          view={view}
          params={params}
          hasBestSellers={bestSellerIds.length > 0}
          hasBothKinds={(page === "sale" || page === "search") && available.some((p) => p.bodySplash) && available.some((p) => !p.bodySplash)}
          priceShortcuts={priceShortcuts}
          onChange={change}
        />
        {hasFilters(view) && <ActiveFilterTags view={view} onChange={change} />}
      </div>

      {isLoading ? (
        <CatalogSkeleton count={12} />
      ) : hasFailed ? (
        <CatalogError code={errorCode ?? "connection"} onRetry={retry} />
      ) : results.length === 0 ? (
        <>
          <NothingFound page={page} view={view} onRemoveFilters={() => change(NO_FILTERS)} />
          {view.search && !hasFilters(view) && (
            <section aria-labelledby="sugestoes" className="border-t border-border pt-12">
              <h2 id="sugestoes" className="mb-6 font-serif text-2xl font-medium tracking-tight md:text-3xl">Conheça também</h2>
              <div className={GRID}>
                {sortProducts(products.filter((p) => p.inStock), "relevance", { rankedIds: bestSellerIds }).slice(0, 4).map((product) => <ShopProductCard key={product.id} product={product} />)}
              </div>
            </section>
          )}
        </>
      ) : (
        <>
          {isFromCache && <CatalogCacheNotice refreshFailed={refreshFailed} onRetry={retry} />}
          <div data-testid="catalogo" className={GRID}>
            {shown.map((product) => <ShopProductCard key={product.id} product={product} />)}
          </div>
          {results.length > BATCH_SIZE && (
            <div className="mt-10 flex flex-col items-center gap-4">
              <p role="status" className="text-sm text-muted-foreground">Mostrando {shown.length} de {results.length}</p>
              {shown.length < results.length && (
                <Button variant="outline" size="lg" className="rounded-full px-8" onClick={showMore}>Mostrar mais</Button>
              )}
            </div>
          )}
        </>
      )}
      {!isLoading && !hasFailed && unisex.length > 0 && (
        <UnisexBlock products={unisex} allHref={`?${changeParams(params, { genero: "unissex" })}`} />
      )}
    </section>
  )
}

function UnisexBlock({ products, allHref }: { products: Product[]; allHref: string }) {
  return (
    <section aria-labelledby="unissex" className="mt-16 border-t border-border pt-12">
      <h2 id="unissex" className="mb-6 font-serif text-2xl font-medium tracking-tight md:text-3xl">Unissex que também combinam</h2>
      <div className={GRID}>
        {products.slice(0, UNISEX_PREVIEW_SIZE).map((product) => <ShopProductCard key={product.id} product={product} />)}
      </div>
      {products.length > UNISEX_PREVIEW_SIZE && (
        <div className="mt-10 text-center">
          <Button asChild variant="outline" size="lg" className="rounded-full">
            <Link to={allHref} state={FROM_TOP}>
              Ver todos os unissex ({products.length})
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      )}
    </section>
  )
}

function SearchField({ value, onChange }: { value: string; onChange: (term: string) => void }) {
  const { draft, setDraft, commitNow } = useUrlText(value, onChange)
  return (
    <form
      role="search"
      className="relative w-full sm:w-96 lg:hidden"
      onSubmit={(event) => {
        event.preventDefault()
        commitNow()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur() // recolhe o teclado do celular
      }}
    >
      <Input type="text" enterKeyHint="search" aria-label="Buscar produtos" placeholder={SEARCH_PLACEHOLDER} value={draft}
        onChange={(event) => setDraft(event.target.value)} className="rounded-2xl pl-9 pr-9 text-ellipsis" />
      <Search aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 my-auto h-4 w-4 text-muted-foreground" />
      {draft && (
        <button type="button" aria-label="Limpar a busca" onClick={() => commitNow("")} className="absolute inset-y-1 right-1 flex w-7 items-center justify-center rounded-full bg-muted hover:bg-muted/80">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </form>
  )
}

function NothingFound({ page, view, onRemoveFilters }: { page: CatalogPageId; view: CatalogView; onRemoveFilters: () => void }) {
  const { notFoundLink } = useWhatsapp()
  const filtered = hasFilters(view)
  const emptySale = page === "sale" && !filtered
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted/50">
        <Sparkles className="h-8 w-8 text-muted-foreground" />
      </div>
      <h2 className="text-xl font-medium">{emptySale ? "Nenhuma promoção no momento" : "Nenhuma fragrância encontrada"}</h2>
      <p className="mt-2 max-w-sm text-muted-foreground">
        {filtered ? "Ajuste os filtros para descobrir fragrâncias que combinam com você."
          : view.search ? "Confira a escrita ou busque só pela marca."
          : "Enquanto isso, conheça os nossos perfumes."}
      </p>
      {filtered ? (
        <Button variant="outline" className="mt-8 rounded-full bg-transparent px-6" onClick={onRemoveFilters}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Remover filtros
        </Button>
      ) : (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {view.search && (
            <Button asChild className="rounded-full px-6">
              <a href={notFoundLink(view.search)} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" className="h-4 w-4" />
                Perguntar no WhatsApp
              </a>
            </Button>
          )}
          <Button asChild variant="outline" className="rounded-full bg-transparent px-6">
            <Link to={ROUTES.perfumes} state={FROM_TOP}>Ver todos os perfumes</Link>
          </Button>
        </div>
      )}
    </div>
  )
}

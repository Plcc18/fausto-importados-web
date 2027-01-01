import { useCallback, useMemo, useState } from "react"
import { ChevronLeft, ChevronRight, RotateCcw, Search, Sparkles, X } from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import {
  catalogTitle, changeParams, hasFilters, NO_FILTERS, pageProducts, readView, selectProducts,
  type CatalogPageId, type CatalogParamChanges, type CatalogView,
} from "@/lib/catalogPages"
import { usePageTitle } from "@/lib/usePageTitle"
import { ROUTES } from "@/routes"
import { Button } from "@/Shadcn-Components/ui/button"
import { Input } from "@/Shadcn-Components/ui/input"
import { ActiveFilterTags, CatalogFilters } from "./CatalogFilters"
import { CatalogCacheNotice, CatalogError, CatalogSkeleton } from "./CatalogStates"
import { FROM_TOP } from "@/lib/fromTop"
import { ShopProductCard } from "./ShopProductCard"
import { useShop } from "./useShop"
import { useUrlText } from "./useUrlText"

const PRODUCTS_PER_PAGE = 12

/** Página de produtos da loja. Filtros, ordenação, busca e número da página ficam no endereço. */
export function CatalogPage({ page }: { page: CatalogPageId }) {
  const { products, status, isFromCache, refreshFailed, errorCode, retry, bestSellerIds } = useShop()
  const [params, setParams] = useSearchParams()
  const view = useMemo(() => readView(params, page), [params, page])
  const title = catalogTitle(page, view)
  usePageTitle(title)

  const change = (changes: CatalogParamChanges, typing = false) => setParams(changeParams(params, changes), { replace: typing })
  const goToPage = (number: number) => setParams(changeParams(params, { pagina: number > 1 ? String(number) : null }), { state: FROM_TOP })

  // Link compartilhado (`?produto=`): o produto vem primeiro, e os detalhes dele abrem uma vez
  const sharedId = page === "search" ? params.get("produto") : null
  const [openedId, setOpenedId] = useState<string | null>(null)
  const ackHighlight = useCallback(() => setOpenedId(sharedId), [sharedId])

  const available = useMemo(() => pageProducts(products, page), [products, page])
  const results = useMemo(
    () => selectProducts(products, page, view, { rankedIds: bestSellerIds, firstId: sharedId }),
    [products, page, view, bestSellerIds, sharedId],
  )
  const totalPages = Math.max(1, Math.ceil(results.length / PRODUCTS_PER_PAGE))
  const pageNumber = Math.min(view.pageNumber, totalPages)
  const start = (pageNumber - 1) * PRODUCTS_PER_PAGE
  const shown = results.slice(start, start + PRODUCTS_PER_PAGE)

  // Vazio com cache ainda não confirmado pela API pode ser só dado velho: nunca vira "nada encontrado"
  const emptyFromCache = status === "success" && isFromCache && results.length === 0
  const isLoading = status === "loading" || (emptyFromCache && !refreshFailed)
  const hasFailed = status === "error" || (emptyFromCache && refreshFailed)

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 md:py-16">
      <div className="mb-10 flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-foreground wrap-anywhere md:text-4xl">{title}</h1>
          <p className="mt-2 min-h-6 text-muted-foreground">
            {status === "success" && !isLoading && !hasFailed && (<>
              {results.length} {results.length === 1 ? "fragrância" : "fragrâncias"}
              {totalPages > 1 && ` · página ${pageNumber} de ${totalPages}`}
            </>)}
          </p>
        </div>
        {page === "search" && <SearchField value={params.get("q") ?? ""} onChange={(q) => change({ q }, true)} />}
        <CatalogFilters
          page={page}
          view={view}
          params={params}
          hasBestSellers={bestSellerIds.length > 0}
          hasBothKinds={(page === "sale" || page === "search") && available.some((p) => p.bodySplash) && available.some((p) => !p.bodySplash)}
          onChange={change}
        />
        {hasFilters(view) && <ActiveFilterTags view={view} onChange={change} />}
      </div>

      {isLoading ? (
        <CatalogSkeleton count={PRODUCTS_PER_PAGE} />
      ) : hasFailed ? (
        <CatalogError code={errorCode ?? "connection"} onRetry={retry} />
      ) : results.length === 0 ? (
        <NothingFound page={page} view={view} onRemoveFilters={() => change(NO_FILTERS)} />
      ) : (
        <>
          {isFromCache && <CatalogCacheNotice refreshFailed={refreshFailed} onRetry={retry} />}
          <div data-testid="catalogo" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {shown.map((product) => (
              <ShopProductCard
                key={product.id}
                product={product}
                highlight={product.id === sharedId && product.id !== openedId}
                onHighlightAck={ackHighlight}
              />
            ))}
          </div>
          {totalPages > 1 && (
            <nav aria-label="Páginas" className="mt-12 flex flex-col items-center gap-3">
              <p className="text-xs text-muted-foreground">Exibindo {start + 1}–{start + shown.length} de {results.length} produtos</p>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Página anterior" onClick={() => goToPage(pageNumber - 1)} disabled={pageNumber === 1}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                {pageButtons(pageNumber, totalPages).map((number, i) =>
                  number === null ? (
                    <span key={`e-${i}`} className="px-1 text-xs text-muted-foreground">…</span>
                  ) : (
                    <Button key={number} variant={number === pageNumber ? "default" : "ghost"} size="icon" className="text-xs"
                      aria-current={number === pageNumber ? "page" : undefined} onClick={() => goToPage(number)}>{number}</Button>
                  ),
                )}
                <Button variant="ghost" size="icon" aria-label="Próxima página" onClick={() => goToPage(pageNumber + 1)} disabled={pageNumber === totalPages}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  )
}

/** Primeira, última e as vizinhas da atual; `null` é o "…" entre elas. */
function pageButtons(current: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const middle = [current - 1, current, current + 1].filter((n) => n > 1 && n < total)
  return [1, ...(current > 3 ? [null] : []), ...middle, ...(current < total - 2 ? [null] : []), total]
}

function SearchField({ value, onChange }: { value: string; onChange: (term: string) => void }) {
  const { draft, setDraft, commitNow } = useUrlText(value, onChange)
  return (
    <form
      role="search"
      className="relative w-full sm:w-96"
      onSubmit={(event) => {
        event.preventDefault()
        commitNow()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur() // recolhe o teclado do celular
      }}
    >
      <Input type="text" enterKeyHint="search" aria-label="Buscar produtos" placeholder="Buscar por marca, nome ou família" value={draft}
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
        <Button asChild variant="outline" className="mt-8 rounded-full bg-transparent px-6">
          <Link to={ROUTES.perfumes} state={FROM_TOP}>Ver todos os perfumes</Link>
        </Button>
      )}
    </div>
  )
}

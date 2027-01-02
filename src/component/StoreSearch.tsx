import { useEffect, useId, useMemo, useState, type KeyboardEvent, type ReactNode } from "react"
import { ArrowRight, MessageCircle, Search, X } from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { cloudinaryUrl } from "@/lib/campaign/image"
import { GENDERS, genderPath, readView, searchPath, selectProducts } from "@/lib/catalogPages"
import { FROM_TOP } from "@/lib/fromTop"
import { formatPrice } from "@/lib/pricing"
import { searchProducts } from "@/lib/productSearch"
import { isSoldOut } from "@/lib/stock"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useWhatsapp } from "@/lib/whatsapp"
import { productPath, ROUTES } from "@/routes"
import { Input } from "@/Shadcn-Components/ui/input"
import { SEARCH_PLACEHOLDER } from "./searchText"
import { useShop } from "./useShop"

const MAX_SUGGESTIONS = 5
const MAX_BRANDS = 3

interface Option {
  key: string
  /** Endereço na loja, ou completo para fora dela (WhatsApp). */
  to: string
  content: ReactNode
  className?: string
}

/** Antes de digitar: gêneros, body splash e as marcas com mais produtos. */
function shortcuts(products: readonly Product[]): Option[] {
  const brands = new Map<string, number>()
  for (const { brand } of products) brands.set(brand.trim(), (brands.get(brand.trim()) ?? 0) + 1)
  const biggest = [...brands].sort((a, b) => b[1] - a[1]).slice(0, MAX_BRANDS)
  return [
    ...GENDERS.filter((g) => g.value !== "unissex").map(({ value, label }) => ({ label, to: genderPath(value) })),
    ...(products.some((p) => p.bodySplash) ? [{ label: "Body Splash", to: ROUTES.bodySplash }] : []),
    ...biggest.map(([brand]) => ({ label: brand, to: searchPath(brand) })),
  ].map(({ label, to }) => ({ key: to, to, content: label, className: "rounded-full border border-border px-4 py-2.5" }))
}

function ProductSuggestion({ product }: { product: Product }) {
  return (
    <>
      <img src={product.image ? cloudinaryUrl(product.image, 96) : "/placeholder.svg"} alt="" className="size-12 shrink-0 rounded-md border border-border bg-white object-contain p-0.5" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{product.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{product.brand}</span>
      </span>
      <span className="shrink-0 font-medium">{isSoldOut(product) ? <span className="text-muted-foreground">Esgotado</span> : formatPrice(product.price)}</span>
    </>
  )
}

interface StoreSearchProps {
  /** Na busca do celular, as sugestões ficam sempre abertas, abaixo do campo; no cabeçalho, flutuam sobre a página. */
  inDialog?: boolean
  closeButton?: ReactNode
  /** Depois de escolher uma sugestão ou pedir todos os resultados. */
  onDone?: () => void
}

/** Campo de busca com atalhos e sugestões. As setas percorrem a lista, e o foco continua no campo. */
export function StoreSearch({ inDialog = false, closeButton, onDone }: StoreSearchProps) {
  const { products, status, isFromCache, refreshFailed, bestSellerIds } = useShop()
  const { notFoundLink } = useWhatsapp()
  const navigate = useNavigate()
  const location = useLocation()
  const listId = useId()

  // O campo mostra a busca da página; em outra página, começa vazio
  const pageTerm = location.pathname === ROUTES.search ? (new URLSearchParams(location.search).get("q") ?? "") : ""
  const [term, setTerm] = useState(pageTerm)
  const [isOpen, setIsOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [lastVisit, setLastVisit] = useState(location.key)
  if (location.key !== lastVisit) {
    setLastVisit(location.key)
    setTerm(pageTerm)
    setIsOpen(false)
    setActive(-1)
  }

  const asked = term.trim()
  const results = useMemo(
    () => (asked ? selectProducts(products, "search", readView(new URLSearchParams({ q: asked }), "search"), bestSellerIds) : []),
    [asked, products, bestSellerIds],
  )
  const correction = useMemo(() => (asked ? searchProducts(products, asked).correction : null), [asked, products])
  // Nada encontrado só vale com o catálogo confirmado: o do cache pode estar velho
  const isWaiting = status === "loading" || (isFromCache && !refreshFailed && results.length === 0)
  const notFound = asked !== "" && status === "success" && !isWaiting && results.length === 0

  const options: Option[] = !asked ? shortcuts(products)
    : results.length > 0 ? [
      ...results.slice(0, MAX_SUGGESTIONS).map((product) => ({
        key: product.id, to: productPath(product.id), content: <ProductSuggestion product={product} />, className: "w-full p-2",
      })),
      { key: "todos", to: searchPath(asked), content: <>Ver todos os resultados ({results.length})<ArrowRight aria-hidden="true" className="h-4 w-4" /></>, className: "w-full justify-center p-3 font-medium" },
    ]
    : notFound ? [{ key: "whatsapp", to: notFoundLink(asked), content: <><MessageCircle aria-hidden="true" className="h-4 w-4" />Perguntar no WhatsApp</>, className: "w-full p-3 font-medium" }]
    : []
  const message = correction ? <>Mostrando resultados para <strong className="font-medium">{correction}</strong></>
    : notFound ? `Não encontramos “${asked}”`
    : asked && isWaiting ? "Buscando..."
    : null

  const showPanel = inDialog || isOpen
  const optionId = (index: number) => `${listId}-${index}`
  useEffect(() => {
    if (active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" })
  }, [active, listId])

  const finish = () => {
    setIsOpen(false)
    setActive(-1)
    onDone?.()
  }
  const type = (text: string) => {
    setTerm(text)
    setActive(-1)
    setIsOpen(true)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0
    if (step !== 0 && options.length > 0) {
      event.preventDefault()
      setIsOpen(true)
      // -1 é o próprio campo, entre o fim e o começo da lista
      setActive((current) => ((current + 1 + step + options.length + 1) % (options.length + 1)) - 1)
    } else if (event.key === "Enter" && showPanel && active >= 0) {
      event.preventDefault()
      document.getElementById(optionId(active))?.click()
    } else if (event.key === "Escape" && !inDialog) {
      setIsOpen(false)
      setActive(-1)
    }
  }

  return (
    <form
      role="search"
      className={inDialog ? "flex min-h-0 flex-col" : "relative"}
      onSubmit={(event) => {
        event.preventDefault()
        navigate(searchPath(term), { state: FROM_TOP })
        finish()
      }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false) }}
    >
      <div className="flex items-center gap-1">
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3.5 my-auto h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            role="combobox"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Buscar na loja"
            aria-autocomplete="list"
            aria-expanded={showPanel && options.length > 0}
            aria-controls={listId}
            aria-activedescendant={showPanel && active >= 0 ? optionId(active) : undefined}
            placeholder={SEARCH_PLACEHOLDER}
            value={term}
            onChange={(event) => type(event.target.value)}
            onFocus={() => setIsOpen(true)}
            onClick={() => setIsOpen(true)}
            onKeyDown={onKeyDown}
            className={cn("rounded-full bg-background pl-10 pr-10 text-ellipsis", inDialog ? "h-11" : "h-10")}
          />
          {term && (
            <button type="button" aria-label="Limpar" onMouseDown={(event) => event.preventDefault()} onClick={() => type("")}
              className="absolute inset-y-0 right-1 my-auto flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
        {closeButton}
      </div>

      {showPanel && <div
        hidden={options.length === 0 && message === null}
        className={inDialog ? "mt-3 min-h-0 overflow-y-auto overscroll-contain" : "absolute right-0 top-full mt-2 max-h-[70vh] w-full min-w-96 overflow-y-auto rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg"}
      >
        <p role="status" className="px-2 text-sm text-muted-foreground not-empty:py-2">{message}</p>
        <div
          id={listId}
          role="listbox"
          aria-label={asked ? "Sugestões" : "Atalhos"}
          className={cn("text-sm", !asked && "flex flex-wrap gap-2 p-1")}
          // o toque numa sugestão não pode tirar o foco do campo, que fecharia a lista antes do clique
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map(({ key, to, content, className }, index) => {
            const props = {
              id: optionId(index),
              role: "option",
              "aria-selected": index === active,
              tabIndex: -1,
              onClick: finish,
              className: cn("flex items-center gap-3 rounded-lg transition-colors hover:bg-muted", index === active && "bg-muted ring-1 ring-ring", className),
            }
            return to.startsWith("/")
              ? <Link key={key} to={to} state={FROM_TOP} {...props}>{content}</Link>
              : <a key={key} href={to} target="_blank" rel="noopener noreferrer" {...props}>{content}</a>
          })}
        </div>
      </div>}
    </form>
  )
}

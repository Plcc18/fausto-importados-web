import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import type { Product } from "@/lib/types"
import type { ResolvedCollection } from "@/lib/campaign/collections"
import { SECTION_PREVIEW_SIZE, sectionElementId, type ShowcaseSection } from "@/lib/showcase"
import { cn } from "@/lib/utils"
import { Button } from "@/Shadcn-Components/ui/button"

type RenderProduct = (product: Product, wide: boolean) => ReactNode

interface CampaignCollectionsProps {
  /** Já cruzadas com o catálogo e sem as vazias (`resolveCollections`). */
  collections: ResolvedCollection[]
  /** Seções fixas da loja, depois das da campanha. No celular, uma fileira que desliza, para não alongar a página. */
  sections?: ShowcaseSection[]
  /** O card de cada produto vem da loja, com o mesmo carrinho e favoritos da vitrine. */
  renderProduct: RenderProduct
  /** Seções abertas ("Ver todos"), pelo slug. A seção cresce no lugar: a vitrine não muda. */
  expanded: ReadonlySet<string>
  onToggle: (slug: string) => void
}

/** Seções entre o banner e a vitrine: coleções da campanha (T24) e as fixas da loja. Sem nenhuma, não aparece nada. */
export function CampaignCollections({ collections, sections = [], renderProduct, expanded, onToggle }: CampaignCollectionsProps) {
  if (collections.length + sections.length === 0) return null
  const shared = (slug: string) => ({ renderProduct, open: expanded.has(slug), onToggle: () => onToggle(slug) })
  return (
    <div className="space-y-16 px-4 py-12 md:py-16" data-testid="campaign-collections">
      {collections.map((c) => <Section key={c.slug} section={c} slides={false} {...shared(c.slug)} />)}
      {sections.map((s) => <Section key={s.slug} section={s} slides {...shared(s.slug)} />)}
    </div>
  )
}

const canAnimate = () =>
  typeof Element.prototype.animate === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Altura da lista fechada, medida nela aberta: até a primeira fileira ou, nas coleções no celular (2 colunas), a segunda. */
function closedHeight(list: HTMLElement, slides: boolean): number {
  const twoRows = !slides && !window.matchMedia("(min-width: 48rem)").matches
  const last = list.children[twoRows ? Math.min(SECTION_PREVIEW_SIZE, list.children.length) - 1 : 0]
  return last ? last.getBoundingClientRect().bottom - list.getBoundingClientRect().top : list.offsetHeight
}

function Section({ section, slides, open, onToggle, renderProduct }: {
  section: ShowcaseSection
  slides: boolean
  open: boolean
  onToggle: () => void
  renderProduct: RenderProduct
}) {
  const { title, slug, products, wide = false } = section
  const root = useRef<HTMLElement>(null)
  const list = useRef<HTMLDivElement>(null)

  // Ao fechar, os cards extras só saem da página quando a animação termina
  const [wasOpen, setWasOpen] = useState(open)
  const [closing, setClosing] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    setClosing(!open && canAnimate())
  }
  const showAll = open || closing

  const animatedFor = useRef(open)
  useLayoutEffect(() => {
    const element = list.current
    if (!element || animatedFor.current === open) return
    animatedFor.current = open
    if (!canAnimate()) return
    const full = `${element.offsetHeight}px`
    const small = `${closedHeight(element, slides)}px`
    const animation = element.animate(
      { height: open ? [small, full] : [full, small], overflow: ["hidden", "hidden"] },
      { duration: open ? 600 : 400, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    )
    animation.onfinish = () => setClosing(false)
    return () => animation.cancel()
  }, [open, slides])

  const toggle = () => {
    onToggle()
    // Fechando do meio da lista, volta para o começo da seção, em vez de cair no que vem depois dela
    if (open && root.current && root.current.getBoundingClientRect().top < 0) {
      root.current.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  const headingId = `colecao-${slug}`
  const listId = `lista-${slug}`
  const label = open ? "Mostrar menos" : `Ver todos (${products.length})`
  return (
    <section ref={root} id={sectionElementId(slug)} aria-labelledby={headingId} className="mx-auto max-w-7xl scroll-mt-28 md:scroll-mt-36">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          {/* Com "novidade" já no nome, a etiqueta só repetiria */}
          {section.isLaunch && !/novidade/i.test(title) && (
            <p className="mb-2 w-fit rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">Novidade</p>
          )}
          <h2 id={headingId} className="font-serif text-2xl font-medium tracking-tight md:text-3xl">
            {title}
          </h2>
        </div>
        {/* Só quando há o que abrir. Com 4, o computador já mostra todos, mas o tablet esconde o último e o celular desliza */}
        {products.length >= SECTION_PREVIEW_SIZE && (
          <Button
            variant="ghost"
            className={cn("shrink-0", products.length === SECTION_PREVIEW_SIZE && (slides ? "lg:hidden" : "max-md:hidden lg:hidden"))}
            aria-expanded={open}
            aria-controls={listId}
            onClick={toggle}
          >
            {label}
            <ChevronDown aria-hidden="true" className={cn("h-4 w-4 transition-transform duration-500 motion-reduce:transition-none", open && "rotate-180")} />
          </Button>
        )}
      </div>
      {/* `relative`: sem ele, os textos só para leitor de tela (absolutos) escapam da fileira e alargam a página */}
      <div
        ref={list}
        id={listId}
        className={cn(
          "grid gap-3",
          wide ? "grid-cols-1" : "md:grid-cols-3 lg:grid-cols-4",
          !wide && (slides && !showAll
            ? "relative -mx-4 snap-x scroll-px-4 auto-cols-[44%] overflow-x-auto px-4 pb-2 max-md:grid-flow-col md:mx-0 md:overflow-visible md:px-0 md:pb-0"
            : "relative grid-cols-2"),
        )}
      >
        {(showAll ? products : products.slice(0, SECTION_PREVIEW_SIZE)).map((product, i) => {
          const extra = i >= SECTION_PREVIEW_SIZE
          return (
            <div
              key={product.id}
              className={cn(
                "min-w-0 snap-start",
                // com 3 colunas (tablet), o 4º ficaria sozinho numa linha; "Ver todos" o mostra
                !showAll && "md:max-lg:[&:nth-child(4)]:hidden",
                // os que chegam sobem em sequência; ao fechar, somem juntos
                extra && open && "animate-in fade-in slide-in-from-bottom-6 fill-mode-both duration-500 motion-reduce:animate-none",
                extra && closing && "opacity-0 transition-opacity duration-300",
              )}
              style={extra && open ? { animationDelay: `${Math.min(i - SECTION_PREVIEW_SIZE, 8) * 60}ms` } : undefined}
            >
              {renderProduct(product, wide)}
            </div>
          )
        })}
      </div>
      {/* Lista comprida: dá para fechar sem voltar ao topo dela */}
      {open && products.length > 2 * SECTION_PREVIEW_SIZE && (
        <div className="mt-6 text-center">
          <Button variant="outline" className="rounded-full" aria-controls={listId} aria-expanded={true} onClick={toggle}>
            Mostrar menos
            <ChevronDown aria-hidden="true" className="h-4 w-4 rotate-180" />
          </Button>
        </div>
      )}
    </section>
  )
}

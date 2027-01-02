import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { ArrowRight, ChevronDown } from "lucide-react"
import { Link } from "react-router-dom"
import type { Product } from "@/lib/types"
import type { ResolvedCollection } from "@/lib/campaign/collections"
import { SPECIAL_PREVIEW_SIZE, specialCardWidth } from "@/lib/sectionLook"
import { SECTION_PREVIEW_SIZE, sectionElementId, type ShowcaseSection } from "@/lib/showcase"
import { FROM_TOP } from "@/lib/fromTop"
import { cn } from "@/lib/utils"
import { SpecialHeading, SpecialSection } from "./SpecialSection"
import { Button } from "@/Shadcn-Components/ui/button"

type RenderProduct = (product: Product, wide: boolean) => ReactNode

interface CampaignCollectionsProps {
  /** Já cruzadas com o catálogo e sem as vazias (`resolveCollections`). */
  collections: ResolvedCollection[]
  /** Seções fixas da loja, depois das da campanha. */
  sections?: ShowcaseSection[]
  /** O card de cada produto vem da loja, com o mesmo carrinho e favoritos da vitrine. */
  renderProduct: RenderProduct
  /** Seções abertas ("Ver todos"), pelo slug. A seção cresce no lugar: a vitrine não muda. */
  expanded: ReadonlySet<string>
  onToggle: (slug: string) => void
}

/**
 * Seções da página inicial: coleções da campanha (T24) e as fixas da loja, todas iguais. Fechadas, mostram
 * até 4 produtos; no celular, numa fileira que desliza, para não alongar a página. Sem nenhuma, não aparece nada.
 */
export function CampaignCollections({ collections, sections = [], renderProduct, expanded, onToggle }: CampaignCollectionsProps) {
  if (collections.length + sections.length === 0) return null
  return (
    <div className="space-y-12 px-4 pb-12 pt-8 md:space-y-16 md:py-16" data-testid="campaign-collections">
      {[...collections, ...sections].map((s: ShowcaseSection) => (
        <Section key={s.slug} section={s} renderProduct={renderProduct} open={expanded.has(s.slug)} onToggle={() => onToggle(s.slug)} />
      ))}
    </div>
  )
}

const canAnimate = () =>
  typeof Element.prototype.animate === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Altura da lista fechada, medida nela aberta: até a fileira do card `last` (o primeiro, se for uma só). */
function closedHeight(list: HTMLElement, last: number): number {
  const card = list.children[last]
  return card ? card.getBoundingClientRect().bottom - list.getBoundingClientRect().top : list.offsetHeight
}

function Section({ section, open: isExpanded, onToggle, renderProduct }: {
  section: ShowcaseSection
  open: boolean
  onToggle: () => void
  renderProduct: RenderProduct
}) {
  const { title, slug, products, wide = false, allHref, look } = section
  const open = isExpanded && !allHref // quem tem página própria não abre no lugar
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

  // Fileira do celular: cabem exatamente 2 cards, e os pontos embaixo mostram que há mais ao deslizar
  const previewSize = look ? SPECIAL_PREVIEW_SIZE : SECTION_PREVIEW_SIZE
  const hasMore = products.length > previewSize
  const stops = showAll || wide || look ? 0 : Math.min(products.length, SECTION_PREVIEW_SIZE) + (hasMore ? 1 : 0) - 1
  const [stop, setStop] = useState(0)
  const updateStop = () => {
    const row = list.current
    const [first, second] = row?.children ?? []
    if (!row || !first || !second) return
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left
    setStop(step > 0 ? Math.round(row.scrollLeft / step) : 0)
  }

  const animatedFor = useRef(open)
  useLayoutEffect(() => {
    const element = list.current
    if (!element || animatedFor.current === open) return
    animatedFor.current = open
    if (!canAnimate()) return
    const full = `${element.offsetHeight}px`
    const small = `${closedHeight(element, look ? previewSize - 1 : 0)}px`
    const animation = element.animate(
      { height: open ? [small, full] : [full, small], overflow: ["hidden", "hidden"] },
      { duration: open ? 600 : 400, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    )
    animation.onfinish = () => setClosing(false)
    return () => animation.cancel()
  }, [open, look, previewSize])

  const toggle = () => {
    onToggle()
    setStop(0) // a fileira sempre recomeça do primeiro
    // Fechando do meio da lista, volta para o começo da seção, em vez de cair no que vem depois dela
    if (open && root.current && root.current.getBoundingClientRect().top < 0) {
      root.current.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  const headingId = `colecao-${slug}`
  const listId = `lista-${slug}`
  const label = open ? "Mostrar menos" : allHref ? "Ver todos" : `Ver todos (${products.length})`
  const endOfRow = {
    "aria-hidden": true,
    tabIndex: -1,
    "data-testid": "ver-todos-fim",
    className: "flex snap-start flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card text-sm font-medium text-card-foreground shadow-sm transition-transform active:scale-[0.98] md:hidden",
    children: (
      <>
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <ArrowRight className="h-5 w-5" />
        </span>
        {label}
      </>
    ),
  }
  const content = (
    <section ref={root} id={sectionElementId(slug)} aria-labelledby={headingId} className="mx-auto max-w-7xl scroll-mt-28 md:scroll-mt-36">
      <div className={cn("mb-6 flex items-end justify-between gap-4", look && "md:min-h-[min(25vw,22rem)] md:items-center")}>
        {look ? <div className="min-w-0 md:max-w-[46%]"><SpecialHeading look={look} title={title} id={headingId} /></div> : <div>
          {/* Com "novidade" já no nome, a etiqueta só repetiria */}
          {section.isLaunch && !/novidade/i.test(title) && (
            <p className="mb-2 w-fit rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">Novidade</p>
          )}
          <h2 id={headingId} className="font-serif text-2xl font-medium tracking-tight md:text-3xl">
            {title}
          </h2>
        </div>}
        {/* Só quando há o que abrir. Com 4, o computador e o celular já mostram todos, mas o tablet esconde o último */}
        {look ? null : allHref ? (
          <Button asChild variant="ghost" className="shrink-0">
            <Link to={allHref} state={FROM_TOP} aria-label={`Ver todos: ${title}`}>
              {label}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        ) : products.length >= SECTION_PREVIEW_SIZE && (
          <Button
            variant="ghost"
            className={cn("shrink-0", products.length === SECTION_PREVIEW_SIZE && "max-md:hidden lg:hidden")}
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
        onScroll={updateStop}
        className={cn(
          look && !wide ? "flex flex-wrap justify-center gap-3" : "grid gap-3",
          look && !wide ? "" : wide ? "grid-cols-1" : "md:grid-cols-3 lg:grid-cols-4",
          !wide && !look && (!showAll
            ? "relative -mx-4 snap-x scroll-px-4 auto-cols-[calc(50%-0.375rem)] overflow-x-auto px-4 pb-2 max-md:grid-flow-col md:mx-0 md:overflow-visible md:px-0 md:pb-0"
            : "relative grid-cols-2"),
        )}
      >
        {(showAll ? products : products.slice(0, previewSize)).map((product, i) => {
          const extra = i >= previewSize
          return (
            <div
              key={product.id}
              className={cn(
                "min-w-0 snap-start",
                look && !wide && specialCardWidth(products.length),
                // com 3 colunas (tablet), o 4º ficaria sozinho numa linha; "Ver todos" o mostra
                !showAll && !look && "md:max-lg:[&:nth-child(4)]:hidden",
                // os que chegam sobem em sequência; ao fechar, somem juntos
                extra && open && "animate-in fade-in slide-in-from-bottom-6 fill-mode-both duration-500 motion-reduce:animate-none",
                extra && closing && "opacity-0 transition-opacity duration-300",
              )}
              style={extra && open ? { animationDelay: `${Math.min(i - previewSize, 8) * 60}ms` } : undefined}
            >
              {renderProduct(product, wide)}
            </div>
          )
        })}
        {/* Fim da fileira no celular: sem ele, pareceria que não há mais nada. Repete o botão do título, que já atende
            teclado e leitor de tela */}
        {!showAll && hasMore && !look && (allHref
          ? <Link to={allHref} state={FROM_TOP} {...endOfRow} />
          : <button type="button" onClick={toggle} {...endOfRow} />)}
      </div>
      {stops > 1 && (
        <div aria-hidden="true" data-testid="pontos" className="mt-3 flex justify-center gap-1.5 md:hidden">
          {Array.from({ length: stops }, (_, i) => (
            <span key={i} className={cn("h-1.5 rounded-full transition-all duration-300", i === stop ? "w-4 bg-primary" : "w-1.5 bg-foreground/25")} />
          ))}
        </div>
      )}
      {/* Lista comprida: dá para fechar sem voltar ao topo dela */}
      {open && !look && products.length > 2 * SECTION_PREVIEW_SIZE && (
        <div className="mt-6 text-center">
          <Button variant="outline" className="rounded-full" aria-controls={listId} aria-expanded={true} onClick={toggle}>
            Mostrar menos
            <ChevronDown aria-hidden="true" className="h-4 w-4 rotate-180" />
          </Button>
        </div>
      )}
    </section>
  )
  if (!look) return content
  return (
    <SpecialSection look={look} toggle={hasMore ? { open, controls: listId, onClick: toggle } : undefined}>
      {content}
    </SpecialSection>
  )
}

import type { ReactNode } from "react"
import { ArrowRight } from "lucide-react"
import type { Product } from "@/lib/types"
import type { ResolvedCollection } from "@/lib/campaign/collections"
import { SECTION_PREVIEW_SIZE, type ShowcaseSection } from "@/lib/showcase"
import { cn } from "@/lib/utils"
import { Button } from "@/Shadcn-Components/ui/button"

interface CampaignCollectionsProps {
  /** Já cruzadas com o catálogo e sem as vazias (`resolveCollections`). */
  collections: ResolvedCollection[]
  /** Seções fixas da loja, depois das da campanha. No celular, uma fileira que desliza, para não alongar a página. */
  sections?: ShowcaseSection[]
  /** O card de cada produto vem da loja, com o mesmo carrinho e favoritos da vitrine. */
  renderProduct: (product: Product, wide: boolean) => ReactNode
  /** "Ver todos": a loja filtra a vitrine pela coleção (`?colecao=`). */
  onShowAll: (slug: string) => void
}

/** Seções entre o banner e a vitrine: coleções da campanha (T24) e as fixas da loja. Sem nenhuma, não aparece nada. */
export function CampaignCollections({ collections, sections = [], renderProduct, onShowAll }: CampaignCollectionsProps) {
  const rows = [
    ...collections.map((c) => ({ ...c, preview: c.products.slice(0, SECTION_PREVIEW_SIZE), slides: false, wide: false })),
    ...sections.map((s) => ({ ...s, slides: true, wide: s.wide === true })),
  ]
  if (rows.length === 0) return null
  return (
    <div className="space-y-16 px-4 py-12 md:py-16" data-testid="campaign-collections">
      {rows.map((collection) => {
        const headingId = `colecao-${collection.slug}`
        return (
          <section key={collection.slug} aria-labelledby={headingId} className="mx-auto max-w-7xl">
            <div className="mb-6 flex items-end justify-between gap-4">
              <h2 id={headingId} className="font-serif text-2xl font-medium tracking-tight md:text-3xl">
                {collection.title}
              </h2>
              {/* Seção fixa que já mostra tudo não tem botão (ex.: novidade de um produto só). Com 4, tem: o tablet esconde o 4º */}
              {(!collection.slides || collection.products.length > Math.min(collection.preview.length, SECTION_PREVIEW_SIZE - 1)) && (
                <Button variant="ghost" className="shrink-0" onClick={() => onShowAll(collection.slug)}>
                  Ver todos ({collection.products.length})
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
            {/* `relative`: sem ele, os textos só para leitor de tela (absolutos) escapam da fileira e alargam a página */}
            <div
              className={cn(
                "grid gap-3 md:grid-cols-3 lg:grid-cols-4",
                collection.wide ? "grid-cols-1 md:grid-cols-1 lg:grid-cols-1" : collection.slides
                  ? "relative -mx-4 snap-x scroll-px-4 auto-cols-[44%] overflow-x-auto px-4 pb-2 max-md:grid-flow-col md:mx-0 md:overflow-visible md:px-0 md:pb-0"
                  : "grid-cols-2",
              )}
            >
              {collection.preview.map((product) => (
                // com 3 colunas (tablet), o 4º ficaria sozinho numa linha; "Ver todos" continua mostrando a coleção
                <div key={product.id} className="min-w-0 snap-start md:max-lg:[&:nth-child(4)]:hidden">{renderProduct(product, collection.wide)}</div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

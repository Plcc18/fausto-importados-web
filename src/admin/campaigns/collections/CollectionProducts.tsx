import { ArrowDown, ArrowUp, ArrowUpToLine, X } from "lucide-react"
import { Button } from "@/Shadcn-Components/ui/button"
import type { Product } from "@/lib/types"
import { DiscountField } from "@/admin/campaigns/collections/DiscountField"
import { NO_DISCOUNT, discountedPrice, type DiscountDraft } from "@/admin/campaigns/collections/discountDraft"
import { formatPrice, isAvailable } from "@/admin/campaigns/collections/productFilters"
import { ProductThumb } from "@/admin/campaigns/collections/ProductThumb"

const move = (ids: readonly string[], from: number, to: number) => {
  const next = [...ids]
  const [id] = next.splice(from, 1)
  next.splice(to, 0, id)
  return next
}

/** Os produtos de uma coleção (ou novidade), na ordem da loja, com reordenar, tirar e, nas campanhas, desconto. */
export function CollectionProducts({
  ids,
  byId,
  errors,
  path,
  collectionDiscount = NO_DISCOUNT,
  discounts = {},
  onDiscountChange,
  onChange,
}: {
  ids: string[]
  /** Produtos ativos; `null` enquanto o catálogo não chega. */
  byId: ReadonlyMap<string, Product> | null
  errors: Partial<Record<string, string>>
  /** Caminho dos produtos desta coleção nos erros da API (`collections[0].products`). */
  path: string
  collectionDiscount?: DiscountDraft
  /** Desconto próprio, por id. */
  discounts?: Record<string, DiscountDraft>
  /** Ausente: a lista não trabalha com desconto. */
  onDiscountChange?: (id: string, discount: DiscountDraft) => void
  onChange: (ids: string[]) => void
}) {
  return (
    // a altura mostra 4 linhas e meia no computador: a linha cortada indica que há mais para rolar
    <ol className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border sm:max-h-64">
      {ids.map((id, index) => {
        const product = byId?.get(id)
        // sem o catálogo ainda não dá para saber se o produto existe
        const name = product?.name ?? (byId ? "Produto desativado ou removido" : "Carregando...")
        const error = errors[`${path}[${index}].productId`] ?? errors[`${path}[${index}]`]
        const own = discounts[id]
        const promotional = product ? discountedPrice(product.price, own ?? collectionDiscount) : null
        const label = (action: string) => `${action}: ${name} (posição ${index + 1})`
        return (
          <li key={id} data-testid={`collection-product-${id}`} className="flex flex-wrap items-center gap-3 p-2">
            <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">{index + 1}</span>
            <ProductThumb src={product?.image} />
            {/* largura mínima do nome: sem espaço para ele, o desconto ou os botões descem de linha */}
            <span className="min-w-0 flex-1 basis-24 sm:basis-40">
              <span className="block truncate text-sm font-medium">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {product
                  ? `${product.brand} · ${formatPrice(product.price)}${isAvailable(product) ? "" : " · esgotado"}`
                  : byId && "Não aparece na loja."}
              </span>
              {promotional !== null && (
                <span className="block text-xs font-medium">{`Na campanha: ${formatPrice(promotional)}`}</span>
              )}
              {error && <span className="block text-xs text-destructive">{error}</span>}
            </span>
            {onDiscountChange && (
              <DiscountField
                label={`Desconto de ${name} (posição ${index + 1})`}
                emptyLabel={collectionDiscount.type ? "Desconto da coleção" : "Sem desconto"}
                discount={own ?? NO_DISCOUNT}
                error={errors[`${path}[${index}].discount.value`] ?? errors[`${path}[${index}].discount.type`]}
                onChange={(discount) => onDiscountChange(id, discount)}
              />
            )}
            <span className="ml-auto flex w-full shrink-0 justify-end gap-1 sm:w-auto">
              <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} aria-label={label("Levar ao início")} title="Levar ao início" onClick={() => onChange(move(ids, index, 0))}>
                <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} aria-label={label("Subir")} title="Subir" onClick={() => onChange(move(ids, index, index - 1))}>
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" disabled={index === ids.length - 1} aria-label={label("Descer")} title="Descer" onClick={() => onChange(move(ids, index, index + 1))}>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={label("Tirar da coleção")} title="Tirar da coleção" onClick={() => onChange(ids.filter((other) => other !== id))}>
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

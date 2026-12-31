import { useEffect, useRef, useState } from "react"
import { Check, Heart, ShoppingBag, X } from "lucide-react"
import { Button } from "@/Shadcn-Components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/Shadcn-Components/ui/sheet"
import { isOnSale } from "@/lib/pricing"
import type { Product } from "@/lib/types"

const formatPrice = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)

interface FavoritesProps {
  isOpen: boolean
  onClose: () => void
  /** Do favoritado por último para o primeiro, já com o preço da campanha. */
  products: Product[]
  onAddToCart: (product: Product) => void
  onRemove: (productId: string) => void
  cartCount: number
  onOpenCart: () => void
}

/** Lateral dos favoritos, irmã da do carrinho. Não mexe nos filtros da vitrine. */
export function Favorites({ isOpen, onClose, products, onAddToCart, onRemove, cartCount, onOpenCart }: FavoritesProps) {
  return (
    <Sheet open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent className="flex h-full w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-6 py-5">
          <div className="flex items-center justify-between">
            <SheetTitle className="flex items-center gap-2 text-lg font-medium">
              <Heart className="h-5 w-5" aria-hidden="true" />
              Meus Favoritos
              {products.length > 0 && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{products.length}</span>
              )}
            </SheetTitle>
            <button onClick={onClose} aria-label="Fechar favoritos" className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <SheetDescription className="sr-only">Produtos que você marcou com o coração.</SheetDescription>
        </SheetHeader>

        {products.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted/50">
              <Heart className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="text-lg font-medium">Nenhum favorito ainda</p>
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">Toque no coração de um produto para guardá-lo aqui.</p>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-border overflow-y-auto px-6">
            {products.map((product) => (
              <FavoriteItem key={product.id} product={product} onAdd={() => onAddToCart(product)} onRemove={() => onRemove(product.id)} />
            ))}
          </ul>
        )}

        {cartCount > 0 && (
          <div className="border-t border-border p-6">
            <Button variant="outline" className="w-full gap-2" onClick={onOpenCart}>
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              Ver carrinho ({cartCount})
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function FavoriteItem({ product, onAdd, onRemove }: { product: Product; onAdd: () => void; onRemove: () => void }) {
  const [justAdded, setJustAdded] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const soldOut = !product.inStock || (product.stockQuantity !== undefined && product.stockQuantity <= 0)

  return (
    <li className="flex gap-4 py-4">
      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-md bg-white">
        <img src={product.image || "/placeholder.svg"} alt="" loading="lazy" className="h-full w-full object-contain p-2" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs uppercase tracking-wider text-muted-foreground">{product.brand}</p>
            <p className="line-clamp-2 text-sm font-medium leading-snug">{product.name}</p>
            <p className="text-xs text-muted-foreground">{product.size}ml</p>
          </div>
          <Button variant="ghost" size="icon-sm" className="-mr-2 -mt-1 text-muted-foreground" aria-label={`Tirar ${product.name} dos favoritos`} title="Tirar dos favoritos" onClick={onRemove}>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <p className="text-sm font-semibold">
            {formatPrice(product.price)}
            {isOnSale(product) && <span className="ml-2 text-xs font-normal text-muted-foreground line-through">{formatPrice(product.originalPrice ?? 0)}</span>}
          </p>
          <Button
            size="sm"
            disabled={soldOut}
            onClick={() => {
              onAdd()
              setJustAdded(true)
              clearTimeout(timer.current)
              timer.current = setTimeout(() => setJustAdded(false), 1800)
            }}
          >
            {justAdded ? <Check className="h-4 w-4" aria-hidden="true" /> : <ShoppingBag className="h-4 w-4" aria-hidden="true" />}
            {soldOut ? "Esgotado" : justAdded ? "Adicionado" : "Adicionar"}
            <span role="status" className="sr-only">{justAdded ? "Produto adicionado ao carrinho" : ""}</span>
          </Button>
        </div>
      </div>
    </li>
  )
}

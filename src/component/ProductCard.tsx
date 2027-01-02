"use client"

import { Link } from "react-router-dom"
import { GENDERS } from "@/lib/catalogPages"
import { formatPrice, isOnSale } from "@/lib/pricing"
import { isSoldOut } from "@/lib/stock"
import { productPath } from "@/routes"
import type { Product } from "@/lib/types"
import { Card, CardContent } from "@/Shadcn-Components/ui/card"
import { Badge } from "@/Shadcn-Components/ui/badge"
import { Heart } from "lucide-react"
import { AddToCartButton } from "./AddToCartButton"
import { OfferBadge } from "./OfferBadge"

interface ProductCardProps {
  product: Product
  /** Quem recebe avisa o cliente (aviso na tela); o card só mostra "Adicionado" no próprio botão. */
  onAddToCart: (product: Product) => boolean
  isFavorite?: boolean
  onToggleFavorite?: (id: string) => void
  /** Selo do produto participante da campanha ("Black Friday", "Natal"...), T24. Sem campanha: nada. */
  campaignBadge?: string | null
  /** O produto está numa novidade da loja: selo "Novo", se não houver desconto. */
  isNew?: boolean
  /** Card largo, com a descrição: foto ao lado do texto (no celular, em cima). */
  wide?: boolean
}

export function ProductCard({
  product,
  onAddToCart,
  isFavorite = false,
  onToggleFavorite,
  campaignBadge = null,
  isNew = false,
  wide = false,
}: ProductCardProps) {
  const hasDiscount = isOnSale(product)
  const isOutOfStock = isSoldOut(product)
  const gender = GENDERS.find((g) => g.value === product.category.toLowerCase())?.label

  // Além da faixa da campanha, um selo só: o que mais interessa a quem compra
  const badgePosition = `absolute left-3 ${campaignBadge ? "top-10" : "top-3"}`
  const badge =
    isOutOfStock ? null :
    hasDiscount ? <OfferBadge product={product} className={badgePosition} /> :
    isNew ? <Badge className={badgePosition}>Novo</Badge> :
    product.bodySplash ? <Badge variant="secondary" className={badgePosition}>Body Splash</Badge> : null

  return (
    <Card
      className={`group relative h-full gap-0 overflow-hidden border border-border bg-card py-0 shadow-sm transition-all duration-300 hover:border-primary/40 hover:shadow-lg has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring ${wide ? "md:flex-row" : ""}`}
    >
      {/* Imagem */}
      <div className={`relative overflow-hidden bg-white ${wide ? "h-72 md:h-auto md:min-h-96 md:w-2/5 md:shrink-0" : "aspect-square"}`}>
        <img
          src={product.image || "/placeholder.svg"}
          alt={product.name}
          loading="lazy"
          // no card largo a foto acompanha a altura do texto: absoluta, preenche sem esticar o card
          className={`w-full h-full object-contain p-3 transition-transform duration-500 group-hover:scale-105 ${wide ? "absolute inset-0" : ""}`}
        />

        {badge}
        {campaignBadge && (
          // Faixa no topo da foto, com a largura toda do card (no celular ele é estreito) e sempre no mesmo lugar;
          // o outro selo desce para abrir espaço. Só é cortada com reticências se nem assim couber.
          <Badge
            title={campaignBadge}
            className="absolute inset-x-0 top-0 w-full rounded-none border-0 bg-campaign-badge py-1 text-campaign-badge-foreground"
          >
            <span className="truncate">{campaignBadge}</span>
          </Badge>
        )}
        {isOutOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80">
            <Badge variant="destructive">Esgotado</Badge>
          </div>
        )}

        {onToggleFavorite && (
          // A área de toque (44 px) é maior que o círculo
          <button
            type="button"
            onClick={() => onToggleFavorite(product.id)}
            title={isFavorite ? "Remover dos favoritos" : "Salvar nos favoritos"}
            className="group/heart absolute bottom-0 right-0 z-10 flex size-11 items-center justify-center"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-background/90 shadow-sm backdrop-blur-sm transition group-hover/heart:bg-background group-active/heart:scale-95">
              <Heart
                key={String(isFavorite)}
                aria-hidden="true"
                className={`h-4 w-4 transition-colors ${
                  isFavorite ? "animate-in zoom-in-50 fill-red-500 text-red-500 duration-300" : "text-muted-foreground"
                }`}
              />
            </span>
          </button>
        )}
      </div>

      {/* Corpo do card: na mesma fileira, o preço e o botão ficam alinhados embaixo, e a sobra só aparece ao lado de um nome maior */}
      <CardContent className={`flex flex-1 flex-col ${wide ? "p-4 md:min-w-0 md:justify-center md:p-10" : "p-3 sm:p-4"}`}>
        <p className="text-xs uppercase tracking-wider text-muted-foreground wrap-anywhere">{product.brand}</p>
        <h3 className={`mt-1 font-medium text-foreground leading-snug wrap-anywhere ${wide ? "text-xl md:text-2xl lg:text-3xl" : "text-sm sm:text-base"}`}>
          {/* O link cobre o card inteiro; o coração e "Adicionar" ficam por cima dele */}
          <Link to={productPath(product.id)} className="outline-none after:absolute after:inset-0">{product.name}</Link>
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">{[`${product.size}ml`, gender].filter(Boolean).join(" · ")}</p>
        {wide && product.description && (
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground line-clamp-3 md:text-base">{product.description}</p>
        )}
        {/* O preço antigo fica ao lado do novo e só desce se não couber */}
        <p className={`flex flex-wrap items-baseline gap-x-2 ${wide ? "mt-3" : "mt-auto pt-2"}`}>
          <span className={`font-semibold text-foreground leading-tight ${wide ? "text-xl md:text-2xl" : "text-base sm:text-lg"}`}>{formatPrice(product.price)}</span>
          {hasDiscount && product.originalPrice != null && (
            <span className="text-xs text-muted-foreground line-through"><span className="sr-only">Antes: </span>{formatPrice(product.originalPrice)}</span>
          )}
        </p>
        <AddToCartButton product={product} onAdd={onAddToCart} className={`relative z-10 mt-3 w-full gap-2 ${wide ? "md:mt-5 md:w-56" : ""}`} />
      </CardContent>
    </Card>
  )
}

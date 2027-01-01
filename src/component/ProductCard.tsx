"use client"

import { Link } from "react-router-dom"
import { isOnSale } from "@/lib/pricing"
import { isSoldOut } from "@/lib/showcase"
import { productPath } from "@/routes"
import type { Product } from "@/lib/types"
import { Card, CardContent } from "@/Shadcn-Components/ui/card"
import { Badge } from "@/Shadcn-Components/ui/badge"
import { Heart, Share2, Check } from "lucide-react"
import { AddToCartButton } from "./AddToCartButton"
import { OfferBadge } from "./OfferBadge"

interface ProductCardProps {
  product: Product
  /** Quem recebe avisa o cliente (aviso na tela); o card só mostra "Adicionado" no próprio botão. */
  onAddToCart: (product: Product) => void
  isFavorite?: boolean
  onToggleFavorite?: (id: string) => void
  onShare?: (id: string) => void
  copiedId?: string | null
  /** Selo do produto participante da campanha ("Black Friday", "Natal"...), T24. Sem campanha: nada. */
  campaignBadge?: string | null
  /** Selo "Novo": o produto está numa novidade da loja. */
  isNew?: boolean
  /** Card largo, com a descrição: foto ao lado do texto (no celular, em cima). */
  wide?: boolean
}

export function ProductCard({
  product,
  onAddToCart,
  isFavorite = false,
  onToggleFavorite,
  onShare,
  copiedId,
  campaignBadge = null,
  isNew = false,
  wide = false,
}: ProductCardProps) {
  const hasDiscount = isOnSale(product)
  const isOutOfStock = isSoldOut(product)

  const categoryLabels: Record<string, string> = {
    masculino: "Masc.", feminino: "Fem.", unissex: "Unissex",
    MASCULINO: "Masc.", FEMININO: "Fem.", UNISSEX: "Unissex",
  }

  const formattedFamilies = product.olfactiveFamily
    ? product.olfactiveFamily
        .split(",")
        .map((f) => f.trim().charAt(0).toUpperCase() + f.trim().slice(1).toLowerCase())
        .join(", ")
    : ""

  const isCopied = copiedId === product.id

  const stockBadge =
    isOutOfStock || product.stockQuantity == null ? null :
    product.stockQuantity <= 3 ? (
      <Badge variant="destructive" className="text-xs">Últimas {product.stockQuantity} un.</Badge>
    ) : (
      <Badge variant="secondary" className="text-xs">{product.stockQuantity} em estoque</Badge>
    )

  return (
    <Card
      className={`group relative gap-0 overflow-hidden border border-border bg-card py-0 shadow-sm transition-all duration-300 hover:border-primary/40 hover:shadow-lg has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring ${wide ? "md:flex-row" : ""}`}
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

        {/* "Oferta"/"Novo" ficam no canto de cima; com o selo da campanha, descem para abrir espaço para a faixa. */}
        {hasDiscount && (
          <OfferBadge product={product} className={`absolute right-3 ${campaignBadge ? "top-10" : "top-3"}`} />
        )}
        {isNew && (
          <Badge className={`absolute left-3 bg-primary text-primary-foreground ${campaignBadge ? "top-10" : "top-3"}`}>Novo</Badge>
        )}
        {campaignBadge && (
          // Faixa no topo da foto, com a largura toda do card (no celular ele é estreito) e sempre no mesmo lugar,
          // com ou sem "Oferta"/"Novo". Só é cortada com reticências se nem assim couber; o nome inteiro está
          // nos detalhes. Embaixo ficam favorito e compartilhar.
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

        {/* Favorito + Compartilhar — sempre visíveis, canto superior esquerdo/direito */}
        {(onToggleFavorite || onShare) && (
          <div className="absolute bottom-2 right-2 z-10 flex gap-1.5">
            {onToggleFavorite && (
              <button
                onClick={() => onToggleFavorite(product.id)}
                title={isFavorite ? "Remover dos favoritos" : "Salvar nos favoritos"}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-background/90 shadow-sm backdrop-blur-sm transition-colors hover:bg-background active:scale-95"
              >
                <Heart
                  key={String(isFavorite)}
                  className={`h-3.5 w-3.5 transition-colors ${
                    isFavorite ? "animate-in zoom-in-50 fill-red-500 text-red-500 duration-300" : "text-muted-foreground"
                  }`}
                />
              </button>
            )}
            {onShare && (
              <button
                onClick={() => onShare(product.id)}
                title="Copiar link do produto"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-background/90 shadow-sm backdrop-blur-sm transition-colors hover:bg-background active:scale-95"
              >
                {isCopied
                  ? <Check className="h-3.5 w-3.5 text-emerald-500" />
                  : <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
                }
              </button>
            )}
          </div>
        )}
      </div>

      {/* Corpo do card */}
      <CardContent className={`flex flex-col ${wide ? "p-4 md:min-w-0 md:flex-1 md:justify-center md:p-10" : "p-3 sm:p-4"}`}>
        <p className="text-xs uppercase tracking-wider text-muted-foreground truncate">{product.brand}</p>
        <h3 className={`mt-1 font-medium text-foreground leading-snug ${wide ? "line-clamp-3 text-xl md:text-2xl lg:text-3xl" : "line-clamp-2 min-h-10 text-sm sm:text-base"}`}>
          {/* O link cobre o card inteiro; favorito, compartilhar e "Adicionar" ficam por cima dele */}
          <Link to={productPath(product.id)} className="outline-none after:absolute after:inset-0">{product.name}</Link>
        </h3>
        <p className="mt-1 text-xs text-muted-foreground truncate leading-none">
          {product.bodySplash && "Body Splash · "}{product.size}ml · {categoryLabels[product.category]} · {formattedFamilies}
        </p>
        {wide && product.description && (
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground line-clamp-3 md:text-base">{product.description}</p>
        )}
        {(!wide || stockBadge) && <div className={`${wide ? "mt-3" : "mt-2"} h-5 flex items-center`}>{stockBadge}</div>}
        <div className={`flex flex-col justify-center ${wide ? "mt-3" : "mt-2 h-10"}`}>
          <span className={`font-semibold text-foreground leading-tight ${wide ? "text-xl md:text-2xl" : "text-base sm:text-lg"}`}>
            R$ {product.price.toFixed(2).replace(".", ",")}
          </span>
          <span className={`text-xs leading-tight ${hasDiscount ? "text-muted-foreground line-through" : wide ? "hidden" : "invisible"}`}>
            {hasDiscount ? `R$ ${product.originalPrice?.toFixed(2).replace(".", ",")}` : "-"}
          </span>
        </div>
        <AddToCartButton product={product} onAdd={onAddToCart} className={`relative z-10 mt-3 w-full gap-2 ${wide ? "md:mt-5 md:w-56" : ""}`} />
      </CardContent>
    </Card>
  )
}

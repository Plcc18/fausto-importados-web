"use client"

import { discountPercent, isOnSale } from "@/lib/pricing"
import { useState, useEffect, useRef } from "react"
import type { Product } from "@/lib/types"
import { Card, CardContent } from "@/Shadcn-Components/ui/card"
import { Button } from "@/Shadcn-Components/ui/button"
import { Badge } from "@/Shadcn-Components/ui/badge"
import { Dialog, DialogContent, DialogTitle } from "@/Shadcn-Components/ui/dialog"
import { Separator } from "@/Shadcn-Components/ui/separator"
import { ShoppingBag, Plus, Minus, Heart, Share2, Check } from "lucide-react"

/** Selo da promoção: "-15%" (arredondado para baixo) ou só "Oferta" se o desconto for menor que 1%. */
function OfferBadge({ percent, className = "" }: { percent: number | null; className?: string }) {
  return (
    <Badge className={`bg-campaign-badge text-campaign-badge-foreground ${className}`}>
      {percent === null ? "Oferta" : (
        <>
          <span className="sr-only">Oferta, {percent}% de desconto</span>
          <span aria-hidden="true">-{percent}%</span>
        </>
      )}
    </Badge>
  )
}

interface ProductCardProps {
  product: Product
  /** Quem recebe avisa o cliente (aviso na tela); o card só mostra "Adicionado" no próprio botão. */
  onAddToCart: (product: Product, quantity?: number) => void
  isFavorite?: boolean
  onToggleFavorite?: (id: string) => void
  onShare?: (id: string) => void
  copiedId?: string | null
  highlight?: boolean
  onHighlightAck?: () => void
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
  highlight = false,
  onHighlightAck,
  campaignBadge = null,
  isNew = false,
  wide = false,
}: ProductCardProps) {
  // Link compartilhado: o card costuma ser montado (catálogo chegou) já com o highlight ligado
  const [isModalOpen, setIsModalOpen] = useState(highlight)
  const [quantity, setQuantity] = useState(1)
  // Confirmação no próprio botão do card: vale também onde o aviso flutuante pode ficar escondido
  const [justAdded, setJustAdded] = useState(false)
  const addedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(addedTimer.current), [])

  const hasDiscount = isOnSale(product)
  const percentOff = discountPercent(product)
  const isFeatured = product.featured === true
  const isOutOfStock =
    !product.inStock ||
    (product.stockQuantity !== undefined && product.stockQuantity <= 0)

  // Abre o modal ao receber highlight (ajuste de estado durante a renderização)
  const [prevHighlight, setPrevHighlight] = useState(highlight)
  if (highlight !== prevHighlight) {
    setPrevHighlight(highlight)
    if (highlight) setIsModalOpen(true)
  }

  // Notifica o pai para limpar o highlight (efeito colateral em componente externo)
  useEffect(() => {
    if (highlight) onHighlightAck?.()
  }, [highlight, onHighlightAck])


  // Handle browser back button to close the modal
  useEffect(() => {
    if (!isModalOpen) return

    const stateName = `modal-${product.id}`
    window.history.pushState({ modal: stateName }, "")

    const handlePopState = () => {
      setIsModalOpen(false)
    }

    window.addEventListener("popstate", handlePopState)

    return () => {
      window.removeEventListener("popstate", handlePopState)
      if (window.history.state?.modal === stateName) {
        window.history.back()
      }
    }
  }, [isModalOpen, product.id])


  const handleAddToCart = () => {
    onAddToCart(product, quantity)
    setQuantity(1)
    setIsModalOpen(false)
  }

  const categoryLabels: Record<string, string> = {
    masculino: "Masc.", feminino: "Fem.", unissex: "Unissex",
    MASCULINO: "Masc.", FEMININO: "Fem.", UNISSEX: "Unissex",
  }
  const categoryLabelsFull: Record<string, string> = {
    masculino: "Masculino", feminino: "Feminino", unissex: "Unissex",
    MASCULINO: "Masculino", FEMININO: "Feminino", UNISSEX: "Unissex",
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
    <>
      <Card
        className={`group cursor-pointer gap-0 overflow-hidden border border-border bg-card py-0 shadow-sm transition-all duration-300 hover:border-primary/40 hover:shadow-lg ${wide ? "md:flex-row" : ""}`}
        onClick={() => setIsModalOpen(true)}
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

          {/* "Oferta"/"Destaque" ficam no canto de cima; com o selo da campanha, descem para abrir espaço para a faixa. */}
          {hasDiscount && (
            <OfferBadge percent={percentOff} className={`absolute right-3 ${campaignBadge ? "top-10" : "top-3"}`} />
          )}
          {isNew && (
            <Badge className={`absolute left-3 bg-primary text-primary-foreground ${campaignBadge ? "top-10" : "top-3"}`}>Novo</Badge>
          )}
          {isFeatured && !hasDiscount && !isNew && (
            <Badge className={`absolute left-3 bg-primary text-primary-foreground ${campaignBadge ? "top-10" : "top-3"}`}>Destaque</Badge>
          )}
          {campaignBadge && (
            // Faixa no topo da foto, com a largura toda do card (no celular ele é estreito) e sempre no mesmo lugar,
            // com ou sem "Oferta"/"Destaque". Só é cortada com reticências se nem assim couber; o nome inteiro está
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
            <div className="absolute bottom-2 right-2 flex gap-1.5">
              {onToggleFavorite && (
                <button
                  onClick={(e) => { e.stopPropagation(); onToggleFavorite(product.id) }}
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
                  onClick={(e) => { e.stopPropagation(); onShare(product.id) }}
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
            {product.name}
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
          <Button
            className={`mt-3 w-full gap-2 ${wide ? "md:mt-5 md:w-56" : ""}`}
            onClick={(e) => {
              e.stopPropagation()
              onAddToCart(product, 1)
              setJustAdded(true)
              clearTimeout(addedTimer.current)
              addedTimer.current = setTimeout(() => setJustAdded(false), 1800)
            }}
            disabled={isOutOfStock}
          >
            {justAdded ? <Check className="h-4 w-4" aria-hidden="true" /> : <ShoppingBag className="h-4 w-4" />}
            {justAdded ? "Adicionado" : "Adicionar"}
            <span role="status" aria-live="polite" className="sr-only">{justAdded ? "Produto adicionado ao carrinho" : ""}</span>
          </Button>
        </CardContent>
      </Card>

      {/* ── Modal de detalhes ── */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-3xl p-0 max-h-[95vh] flex flex-col overflow-hidden">
          <DialogTitle className="sr-only">{product.name}</DialogTitle>



          {/* Conteúdo rolável */}
          <div className="flex flex-col md:flex-row overflow-y-auto">
            {/* Imagem */}
            <div className="relative bg-white md:flex-1 flex items-center justify-center min-h-64 shrink-0">
              <img
                src={product.image || "/placeholder.svg"}
                alt={product.name}
                className="max-w-full max-h-72 md:max-h-96 object-contain p-6"
              />
              {isOutOfStock && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80">
                  <Badge variant="destructive">Esgotado</Badge>
                </div>
              )}
            </div>

            {/* Detalhes */}
            <div className="flex flex-col p-6 md:flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                {product.bodySplash && <Badge variant="outline">Body Splash</Badge>}
                <Badge variant="outline">{categoryLabelsFull[product.category]}</Badge>
                {product.olfactiveFamily && product.olfactiveFamily.split(",").map((f) => (
                  <Badge key={f} variant="secondary">
                    {f.trim().charAt(0).toUpperCase() + f.trim().slice(1).toLowerCase()}
                  </Badge>
                ))}
                {hasDiscount && <OfferBadge percent={percentOff} />}
                {campaignBadge && <Badge className="bg-campaign-badge text-campaign-badge-foreground">{campaignBadge}</Badge>}
              </div>

              <p className="mt-4 text-sm uppercase tracking-wider text-muted-foreground">{product.brand}</p>
              <h2 className="mt-1 text-2xl font-semibold text-foreground">{product.name}</h2>
              <p className="text-sm text-muted-foreground">{product.size}ml</p>

              <div className="mt-2">
                {product.stockQuantity != null && !isOutOfStock && (
                  product.stockQuantity <= 3 ? (
                    <Badge variant="destructive" className="text-xs">
                      Últimas {product.stockQuantity} unidade{product.stockQuantity > 1 ? "s" : ""}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs">{product.stockQuantity} em estoque</Badge>
                  )
                )}
              </div>

              <Separator className="my-4" />
              <p className="text-muted-foreground leading-relaxed">{product.description}</p>
              <Separator className="my-4" />

              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold text-foreground">
                  R$ {product.price.toFixed(2).replace(".", ",")}
                </span>
                {hasDiscount && (
                  <span className="text-lg text-muted-foreground line-through">
                    R$ {product.originalPrice?.toFixed(2).replace(".", ",")}
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-center gap-4">
                <div className="flex items-center gap-2 rounded-md border border-input">
                  <Button variant="ghost" size="icon" aria-label="Diminuir a quantidade" onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-8 text-center font-medium">{quantity}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Aumentar a quantidade"
                    onClick={() => {
                      const max = product.stockQuantity ?? Infinity
                      setQuantity(Math.min(quantity + 1, max))
                    }}
                    disabled={product.stockQuantity !== undefined && quantity >= product.stockQuantity}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <Button className="flex-1 gap-2" onClick={handleAddToCart} disabled={isOutOfStock}>
                  <ShoppingBag className="h-4 w-4" />
                  Adicionar ao Carrinho
                </Button>
              </div>

              {/* Favorito + Compartilhar no modal */}
              <div className="mt-4 flex gap-2">
                {onToggleFavorite && (
                  <Button variant="outline" className="flex-1 gap-2" onClick={() => onToggleFavorite(product.id)}>
                    <Heart className={`h-4 w-4 ${isFavorite ? "fill-red-500 text-red-500" : ""}`} />
                    {isFavorite ? "Remover favorito" : "Salvar"}
                  </Button>
                )}
                {onShare && (
                  <Button variant="outline" className="gap-2" onClick={() => onShare(product.id)}>
                    {isCopied
                      ? <Check className="h-4 w-4 text-emerald-500" />
                      : <Share2 className="h-4 w-4" />
                    }
                    {isCopied ? "Copiado!" : "Compartilhar"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
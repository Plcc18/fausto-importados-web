import { useEffect, useRef, useState } from "react"
import { Check, Heart, MessageCircle, Minus, Plus, RefreshCw, Share2, ShieldCheck, Truck } from "lucide-react"
import { Link, useParams } from "react-router-dom"
import { cloudinaryUrl } from "@/lib/campaign/image"
import { FAMILIES, GENDERS, genderPath } from "@/lib/catalogPages"
import { formatPrice, isOnSale } from "@/lib/pricing"
import { isSoldOut, knownStock, quantityLimit } from "@/lib/stock"
import { similarProducts } from "@/lib/similarProducts"
import type { Product } from "@/lib/types"
import { usePageTitle } from "@/lib/usePageTitle"
import { useWhatsapp } from "@/lib/whatsapp"
import { productPath, ROUTES } from "@/routes"
import { Badge } from "@/Shadcn-Components/ui/badge"
import { Button } from "@/Shadcn-Components/ui/button"
import { AddToCartButton } from "./AddToCartButton"
import { CatalogCacheNotice, CatalogError, ProductSkeleton } from "./CatalogStates"
import { Breadcrumb } from "./Breadcrumb"
import { OfferBadge } from "./OfferBadge"
import { ShopProductCard } from "./ShopProductCard"
import { StockLimitNote } from "./StockLimitNote"
import { useShop } from "./useShop"

/** Página de um produto (`/produto/:id`). Sai do catálogo já carregado, com o preço da campanha. */
export function ProductPage() {
  const { id = "" } = useParams()
  const { products, status, isFromCache, refreshFailed, errorCode, retry } = useShop()
  const product = products.find((p) => p.id === id)

  let content
  if (product) content = <ProductDetails key={id} product={product} />
  // Fora do cache ainda não quer dizer fora da loja: o produto pode ser novo
  else if (status === "error" || (isFromCache && refreshFailed)) content = <CatalogError code={errorCode ?? "connection"} onRetry={retry} />
  else if (status === "loading" || isFromCache) content = <ProductSkeleton />
  else content = <ProductNotFound />

  return (
    <div className="mx-auto max-w-7xl px-4 pb-6 pt-2 md:pb-10 md:pt-4">
      {product && isFromCache && <CatalogCacheNotice refreshFailed={refreshFailed} onRetry={retry} />}
      {content}
    </div>
  )
}

function ProductNotFound() {
  usePageTitle("Produto não encontrado")
  return (
    <div className="flex flex-col items-center py-24 text-center">
      <h1 className="font-serif text-3xl font-medium tracking-tight text-balance">Este produto não está mais na loja</h1>
      <p className="mt-3 max-w-md text-muted-foreground">Ele pode ter saído do catálogo, ou o link veio incompleto.</p>
      <Button asChild className="mt-8 rounded-full px-6"><Link to={ROUTES.perfumes}>Ver todos os perfumes</Link></Button>
    </div>
  )
}

const familyLabel = (value: string) => {
  const family = value.trim().toLowerCase()
  return FAMILIES.find((f) => f.value === family)?.label ?? family
}

function ProductDetails({ product }: { product: Product }) {
  const shop = useShop()
  const { whatsappLink } = useWhatsapp()
  usePageTitle(`${product.name}, ${product.brand}`)

  const gender = GENDERS.find((g) => g.value === product.category.toLowerCase())
  const list = product.bodySplash
    ? { label: "Body Splash", to: ROUTES.bodySplash }
    : gender ? { label: gender.perfumes, to: genderPath(gender.value) } : { label: "Perfumes", to: ROUTES.perfumes }
  const soldOut = isSoldOut(product)
  const isFavorite = shop.favorites.includes(product.id)
  const isCopied = shop.copiedId === product.id
  const similar = similarProducts(shop.products, product, shop.bestSellerIds, 4)

  const link = new URL(productPath(product.id), window.location.origin)
  const question = soldOut
    ? `Olá! Quando ${product.name} (${product.brand}) volta ao estoque?\n${link}`
    : `Olá! Tenho uma dúvida sobre ${product.name} (${product.brand}):\n${link}`

  const stock = knownStock(product)
  const inBag = shop.cartItems.find((item) => item.product.id === product.id)?.quantity ?? 0
  const limit = Math.max(1, quantityLimit(product) - inBag) // o que ainda cabe, contando o que já está na sacola
  const [chosen, setChosen] = useState(1)
  const quantity = Math.min(chosen, limit)
  const [showLimit, setShowLimit] = useState(false)
  const changeQuantity = (next: number) => {
    setShowLimit(next > limit)
    setChosen(Math.min(next, limit))
  }
  const add = (added: Product) => {
    const wasAdded = shop.addToCartWithToast(added, quantity)
    changeQuantity(1)
    return wasAdded
  }

  // Barra de compra do celular: só depois que o botão principal sai por cima da tela
  const buyButton = useRef<HTMLDivElement>(null)
  const [showBar, setShowBar] = useState(false)
  useEffect(() => {
    const element = buyButton.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting && entry.boundingClientRect.top < 0))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const price = (
    <>
      <span className="font-semibold">{formatPrice(product.price)}</span>
      {isOnSale(product) && (
        <span className="ml-2 text-sm font-normal text-muted-foreground line-through"><span className="sr-only">Antes: </span>{formatPrice(product.originalPrice)}</span>
      )}
    </>
  )

  return (
    <article>
      <Breadcrumb parent={list} current={product.name} />

      <div className="mt-2 grid gap-6 md:grid-cols-2 md:gap-10 lg:gap-16">
        <div className="relative flex aspect-square items-center justify-center self-start overflow-hidden rounded-xl border border-border bg-white">
          <img src={product.image ? cloudinaryUrl(product.image, 900) : "/placeholder.svg"} alt={product.name} fetchPriority="high" className="h-full w-full object-contain p-6" />
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap gap-2 empty:hidden">
            {shop.campaignBadge && shop.participantIds.has(product.id) && <Badge className="bg-campaign-badge text-campaign-badge-foreground">{shop.campaignBadge}</Badge>}
            {isOnSale(product) && <OfferBadge product={product} />}
            {shop.newIds.has(product.id) && <Badge>Novo</Badge>}
            {soldOut && <Badge variant="destructive">Esgotado</Badge>}
          </div>
          <p className="mt-3 text-sm uppercase tracking-wider text-muted-foreground">{product.brand}</p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight wrap-anywhere md:text-4xl">{product.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{[product.bodySplash && "Body Splash", `${product.size}ml`, gender?.label].filter(Boolean).join(" · ")}</p>

          <p className="mt-5 text-3xl">{price}</p>
          <p className="mt-1 text-sm text-muted-foreground">em até 12x no cartão</p>

          <div ref={buyButton} className="mt-6 flex gap-3">
            {!soldOut && (
              <div role="group" aria-label="Quantidade" className="flex h-12 shrink-0 items-center rounded-full border border-border">
                <Button variant="ghost" size="icon" className="h-full w-10 rounded-full" aria-label="Diminuir a quantidade" disabled={quantity === 1} onClick={() => changeQuantity(quantity - 1)}>
                  <Minus aria-hidden="true" className="h-4 w-4" />
                </Button>
                <span aria-live="polite" className="w-6 text-center font-medium tabular-nums">{quantity}</span>
                <Button variant="ghost" size="icon" className="h-full w-10 rounded-full" aria-label="Aumentar a quantidade" disabled={stock === undefined && quantity === limit} onClick={() => changeQuantity(quantity + 1)}>
                  <Plus aria-hidden="true" className="h-4 w-4" />
                </Button>
              </div>
            )}
            <AddToCartButton product={product} onAdd={add} size="lg" className="h-12 min-w-0 flex-1 px-4" label={soldOut ? "Esgotado" : "Adicionar à sacola"} />
          </div>
          <p role="status" className="mt-3 text-sm text-muted-foreground empty:hidden">
            {showLimit && stock !== undefined && <>{inBag > 0 && `Você já tem ${inBag} na sacola. `}<StockLimitNote product={product} available={stock} /></>}
          </p>
          <Button asChild variant="outline" size="lg" className="mt-3 h-12 w-full">
            <a href={whatsappLink(question)} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" className="h-4 w-4" />
              {soldOut ? "Perguntar quando volta" : "Tirar dúvida no WhatsApp"}
            </a>
          </Button>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" className="flex-1" aria-pressed={isFavorite} onClick={() => shop.toggleFavorite(product.id)}>
              <Heart aria-hidden="true" className={`h-4 w-4 ${isFavorite ? "fill-red-500 text-red-500" : ""}`} />
              {isFavorite ? "Nos favoritos" : "Favoritar"}
            </Button>
            <Button variant="ghost" className="flex-1" onClick={() => shop.share(product.id)}>
              {isCopied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Share2 aria-hidden="true" className="h-4 w-4" />}
              {isCopied ? "Link copiado" : "Compartilhar"}
            </Button>
          </div>

          {product.description && (
            <section className="mt-8">
              <h2 className="text-base font-semibold">Sobre a fragrância</h2>
              <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed text-muted-foreground">{product.description}</p>
            </section>
          )}
          {product.olfactiveFamily && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Família olfativa:</span>
              {product.olfactiveFamily.split(",").map((family) => <Badge key={family} variant="secondary">{familyLabel(family)}</Badge>)}
            </div>
          )}

          <ul className="mt-8 space-y-4 border-t border-border pt-6 text-sm">
            <li className="flex gap-3">
              <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
              <span><strong className="font-medium">100% original.</strong> <span className="text-muted-foreground">Fragrância importada, com autenticidade garantida.</span></span>
            </li>
            <li className="flex gap-3">
              <Truck aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
              <span><strong className="font-medium">Entrega.</strong> <span className="text-muted-foreground">O prazo varia conforme a sua localidade. Confirme pelo WhatsApp.</span></span>
            </li>
            <li className="flex gap-3">
              <RefreshCw aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
              <span>
                <strong className="font-medium">Troca e devolução.</strong>{" "}
                <span className="text-muted-foreground">Até 7 dias após o recebimento. Veja as condições nos <Link to={ROUTES.terms} className="underline underline-offset-2 hover:text-foreground">Termos de Uso</Link>.</span>
              </span>
            </li>
          </ul>
        </div>
      </div>

      {similar.length > 0 && (
        <section aria-labelledby="similares" className="mt-16 border-t border-border pt-12">
          <h2 id="similares" className="mb-6 font-serif text-2xl font-medium tracking-tight md:text-3xl">Você também pode gostar</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {similar.map((p) => <ShopProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {/* `sticky` no fim da página: acompanha a tela e para antes do rodapé, sem cobrir os links dele */}
      <div data-testid="barra-de-compra" hidden={!showBar}
        className="sticky bottom-0 z-40 -mx-4 mt-8 flex items-center justify-between gap-4 border-t border-border bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
        <p className="min-w-0 text-lg leading-tight">{price}</p>
        <AddToCartButton product={product} onAdd={add} className="h-11 shrink-0 px-6" label={soldOut ? "Esgotado" : quantity > 1 ? `Adicionar ${quantity}` : "Adicionar"} />
      </div>
    </article>
  )
}

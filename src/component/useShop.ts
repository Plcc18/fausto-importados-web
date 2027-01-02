import { createContext, useCallback, useContext, useMemo, useState } from "react"
import { toast } from "sonner"
import type { CartItem, Product } from "@/lib/types"
import { addToCart, clearCart, getCart, getCartCount, removeFromCart, saveCart, updateCartQuantity } from "@/lib/store"
import { applyCampaignPrices, applyCampaignPricesToCart } from "@/lib/campaign/prices"
import { campaignBadgeLabel, campaignProductIds, resolveCollections } from "@/lib/campaign/collections"
import { activeCampaignStore, useActiveCampaign, usePreviewState } from "@/lib/campaign/useActiveCampaign"
import { BEST_SELLERS, LAUNCHES, PRICE_RANGES, STORE_CONTACT, useHomeExtra } from "@/lib/homeExtras"
import { bestSellersSection, bodySplashSection, featuredSection, launchSection } from "@/lib/showcase"
import { knownStock, quantityLimit, units, type StockChange } from "@/lib/stock"
import { applyShortage, useCartReconciliation } from "@/lib/useCartReconciliation"
import { useProducts } from "@/lib/useProducts"
import { storeChat } from "@/lib/whatsapp"
import { productPath } from "@/routes"

const FAVORITES_KEY = "fausto_favorites"

function getFavorites(): string[] {
  try { return JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? "[]") }
  catch { return [] }
}
function saveFavorites(ids: string[]) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids))
}
const shareUrl = (productId: string) => new URL(productPath(productId), window.location.origin).toString()

/** Catálogo com a campanha aplicada, e as seções que saem dele. */
function useCatalog() {
  const { products: catalog, status, isFromCache, refreshFailed, errorCode, retry } = useProducts()
  // Os produtos das coleções vêm do catálogo já carregado (só os IDs vêm da campanha): nenhuma requisição a mais
  const { campaign } = useActiveCampaign()
  // Preço promocional (T43): só na exibição. `catalog` guarda sempre o preço cadastrado, então o preço normal volta
  // sozinho quando a campanha sai do ar
  const products = useMemo(() => applyCampaignPrices(catalog, campaign), [catalog, campaign])
  const collections = useMemo(() => resolveCollections(campaign, products), [campaign, products])
  // Seções fixas da loja, abaixo das da campanha
  const catalogReady = status === "success" && !isFromCache
  const bestSellerIds = useHomeExtra(BEST_SELLERS, catalogReady)
  const launches = useHomeExtra(LAUNCHES, catalogReady)
  const priceRanges = useHomeExtra(PRICE_RANGES, catalogReady)
  const whatsapp = useHomeExtra(STORE_CONTACT, catalogReady)
  const sections = useMemo(() => [
    featuredSection(products, bestSellerIds),
    ...launches.map((launch) => launchSection(products, launch)),
    bodySplashSection(products, bestSellerIds),
    bestSellersSection(products, bestSellerIds),
  ].filter((section) => section !== null), [products, bestSellerIds, launches])
  // Selo "Novo", também na vitrine
  const newIds = useMemo(() => new Set(sections.filter((s) => s.isLaunch).flatMap((s) => s.products.map((p) => p.id))), [sections])
  // Selo só nos produtos das coleções que estão de fato na tela
  const participantIds = useMemo(() => campaignProductIds(collections), [collections])
  const campaignBadge = campaign ? campaignBadgeLabel(campaign.type) : null

  return {
    /** Com o preço cadastrado. Para mostrar, use `products`. */
    catalog,
    products, status, isFromCache, refreshFailed, errorCode, retry,
    campaign, collections, sections, bestSellerIds, priceRanges, whatsapp, newIds, participantIds, campaignBadge,
  }
}

/** Aviso de produto adicionado: um só, que os próximos atualizam. */
const ADDED_TOAST = "cart-add"
const LIMIT_TOAST = "cart-limit"

/** Carrinho guardado no aparelho, sempre com o preço cadastrado; `cartItems` é o que se mostra. */
function useCart({ catalog, campaign, retry, whatsapp }: ReturnType<typeof useCatalog>) {
  const [cart, setCart] = useState<CartItem[]>(getCart)
  const cartItems = useMemo(() => applyCampaignPricesToCart(cart, campaign), [cart, campaign])
  const [stockChanges, setStockChanges] = useState<StockChange[]>([])
  const [isCartOpen, setCartOpen] = useState(false)
  const setIsCartOpen = useCallback((open: boolean) => {
    if (open) [ADDED_TOAST, LIMIT_TOAST].forEach((id) => toast.dismiss(id)) // cobririam o "Finalizar Compra"
    else setStockChanges([]) // já leu; o que mudar com a sacola fechada aparece quando ela abrir
    setCartOpen(open)
  }, [])
  const ackStockChanged = useCallback(() => setStockChanges([]), [])
  const addStockChanges = (changes: StockChange[]) =>
    setStockChanges((prev) => [...prev.filter((p) => !changes.some((c) => c.id === p.id)), ...changes])

  useCartReconciliation(setCart, isCartOpen, addStockChanges)

  /**
   * Sem aviso flutuante: para quem já confirma no próprio botão. Devolve `false`, e avisa, se a quantidade passa do que
   * há: nada entra na sacola.
   */
  const addProduct = (product: Product, quantity = 1) => {
    const registered = catalog.find((p) => p.id === product.id) ?? product // com o preço cadastrado, não o da campanha
    const inBag = getCart().find((item) => item.product.id === product.id)?.quantity ?? 0
    if (inBag + quantity > quantityLimit(registered)) {
      toast.dismiss(ADDED_TOAST)
      toast.info(`Temos ${units(knownStock(registered) ?? quantityLimit(registered))} à pronta entrega`, {
        id: LIMIT_TOAST,
        description: inBag > 0 ? `Você já tem ${inBag} na sacola. Quer mais?` : "Quer mais?",
        action: { label: "WhatsApp", onClick: () => window.open(storeChat(whatsapp).wantMoreLink([registered.name]), "_blank") },
      })
      return false
    }
    for (let i = 0; i < quantity; i++) addToCart(registered)
    setCart(getCart())
    return true
  }
  const addToCartWithToast = (product: Product, quantity = 1) => {
    if (!addProduct(product, quantity)) return false
    toast.success(quantity > 1 ? `${quantity}× ${product.name} adicionados à sacola` : `${product.name} adicionado à sacola`, {
      id: ADDED_TOAST, // vários toques seguidos atualizam o mesmo aviso, sem empilhar
      action: { label: "Ver sacola", onClick: () => setIsCartOpen(true) },
    })
    return true
  }

  return {
    cartItems,
    cartCount: getCartCount(cart),
    isCartOpen, setIsCartOpen, stockChanges, ackStockChanged, addProduct, addToCartWithToast,
    updateQuantity: (productId: string, quantity: number) => { updateCartQuantity(productId, quantity); setCart(getCart()) },
    removeProduct: (productId: string) => { removeFromCart(productId); setCart(getCart()) },
    clearAll: () => { clearCart(); setCart([]) },
    /** A API recusou o pedido por falta de estoque: a sacola fica com o que há, e o catálogo é buscado de novo. */
    handleShortage: (shortage: { productId: string; available: number }[]) => {
      const { cart: adjusted, changes } = applyShortage(getCart(), shortage)
      saveCart(adjusted)
      setCart(adjusted)
      addStockChanges(changes)
      retry()
    },
    /** A API recusou o pedido porque o total mudou: busca de novo a campanha e o catálogo (o carrinho, ao fechar). */
    refreshPrices: () => { activeCampaignStore.refresh(); retry() },
  }
}

function useFavorites(products: Product[]) {
  const [favorites, setFavorites] = useState<string[]>(getFavorites)
  const [isFavoritesOpen, setIsFavoritesOpen] = useState(false)

  const toggleFavorite = useCallback((productId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
      saveFavorites(next)
      return next
    })
  }, [])

  // O favoritado por último primeiro. Produto que saiu do catálogo não aparece nem conta
  const favoriteProducts = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]))
    return [...favorites].reverse().flatMap((id) => byId.get(id) ?? [])
  }, [favorites, products])

  return { favorites, favoriteProducts, toggleFavorite, isFavoritesOpen, setIsFavoritesOpen }
}

/** Compartilhar: funciona no desktop (clipboard) e mobile (share nativo). */
function useShare() {
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const share = useCallback(async (productId: string) => {
    const url = shareUrl(productId)

    // navigator.share é confiável apenas em mobile.
    // No desktop Chrome/Firefox mostra erro "Não foi possível compartilhar".
    const isMobile = /Mobi|Android|iPhone|iPad|IEMobile|Opera Mini/i.test(navigator.userAgent)

    if (isMobile && navigator.share) {
      try {
        await navigator.share({ url, title: "Fausto Importados" })
        return
      } catch {
        // Usuário cancelou — não fazer nada
        return
      }
    }

    // Desktop: sempre copia o link direto para a área de transferência
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Fallback para HTTP ou navegadores antigos sem clipboard API
      const input = document.createElement("input")
      input.value = url
      input.style.position = "fixed"
      input.style.opacity = "0"
      document.body.appendChild(input)
      input.focus()
      input.select()
      document.execCommand("copy")
      document.body.removeChild(input)
    }
    setCopiedId(productId)
    setTimeout(() => setCopiedId(null), 2000)
  }, [])

  return { copiedId, share }
}

/** Tudo o que as páginas da loja compartilham. Só o `ShopProvider` chama; as páginas usam `useShop`. */
export function useShopState() {
  const shop = useCatalog()
  const cart = useCart(shop)
  const favorites = useFavorites(shop.products)
  const sharing = useShare()
  const previewing = usePreviewState().id !== null
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  return { ...shop, ...cart, ...favorites, ...sharing, previewing, isSearchOpen, setIsSearchOpen }
}

export const ShopContext = createContext<ReturnType<typeof useShopState> | null>(null)

/** Catálogo, campanha, carrinho e favoritos, iguais em todas as páginas da loja. */
export function useShop() {
  const shop = useContext(ShopContext)
  if (!shop) throw new Error("useShop precisa estar dentro de <ShopProvider>")
  return shop
}

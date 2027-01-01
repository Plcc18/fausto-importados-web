import type { Product } from "@/lib/types"
import { ProductCard } from "./ProductCard"
import { useShop } from "./useShop"

interface ShopProductCardProps {
  product: Product
  wide?: boolean
  highlight?: boolean
  onHighlightAck?: () => void
}

/** Card já ligado ao carrinho, aos favoritos e aos selos da loja: igual em todas as listas. */
export function ShopProductCard({ product, ...display }: ShopProductCardProps) {
  const shop = useShop()
  return (
    <ProductCard
      {...display}
      product={product}
      onAddToCart={shop.addToCartWithToast}
      isFavorite={shop.favorites.includes(product.id)}
      onToggleFavorite={shop.toggleFavorite}
      onShare={shop.share}
      copiedId={shop.copiedId}
      isNew={shop.newIds.has(product.id)}
      campaignBadge={shop.participantIds.has(product.id) ? shop.campaignBadge : null}
    />
  )
}

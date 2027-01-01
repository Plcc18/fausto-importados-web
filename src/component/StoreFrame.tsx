import type { ReactNode } from "react"
import { CampaignDecorations } from "./CampaignDecorations"
import { StoreFooter } from "./StoreFooter"
import { StoreHeader } from "./StoreHeader"
import { StoreSearch } from "./StoreSearch"
import { useShop } from "./useShop"

/** O que toda página da loja tem em volta: enfeites da campanha, cabeçalho e rodapé. */
export function StoreFrame({ children }: { children: ReactNode }) {
  const { campaign, products, status, favorites, favoriteProducts, cartCount, setIsFavoritesOpen, setIsCartOpen, setIsSearchOpen } = useShop()
  const hasBodySplash = products.some((p) => p.bodySplash)
  return (
    <div className="min-h-screen bg-background">
      {/* Enfeites da campanha (T25): por cima da loja, sem receber cliques */}
      <CampaignDecorations decorations={campaign?.content.decorations ?? []} />
      <StoreHeader
        hasBodySplash={hasBodySplash}
        favoritesCount={status === "success" ? favoriteProducts.length : favorites.length}
        cartCount={cartCount}
        search={<StoreSearch />}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenFavorites={() => setIsFavoritesOpen(true)}
        onOpenCart={() => setIsCartOpen(true)}
      />
      <main>{children}</main>
      <StoreFooter hasBodySplash={hasBodySplash} />
    </div>
  )
}

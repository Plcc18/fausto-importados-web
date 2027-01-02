import type { ReactNode } from "react"
import { Outlet } from "react-router-dom"
import { WhatsappContext } from "@/lib/whatsapp"
import { Cart } from "./Cart"
import { Favorites } from "./Favorites"
import { SearchDialog } from "./SearchDialog"
import { StoreFrame } from "./StoreFrame"
import { ShopContext, useShopState } from "./useShop"

/**
 * Estado comum das páginas da loja, com as laterais do carrinho e dos favoritos e a busca do celular. Fica acima das rotas: trocar de
 * página não perde o carrinho nem busca o catálogo de novo.
 */
export function ShopProvider({ children }: { children: ReactNode }) {
  const shop = useShopState()
  return (
    <ShopContext value={shop}>
      <WhatsappContext value={shop.whatsapp}>
        {children}
        <SearchDialog />
        <Favorites
          isOpen={shop.isFavoritesOpen}
          onClose={() => shop.setIsFavoritesOpen(false)}
          products={shop.favoriteProducts}
          // sem o aviso flutuante: ele cobriria o "Ver sacola" da lateral, e o próprio botão já confirma
          onAddToCart={shop.addProduct}
          onRemove={shop.toggleFavorite}
          cartCount={shop.cartCount}
          onOpenCart={() => { shop.setIsFavoritesOpen(false); shop.setIsCartOpen(true) }}
        />
        <Cart
          isOpen={shop.isCartOpen}
          onClose={() => shop.setIsCartOpen(false)}
          items={shop.cartItems}
          onUpdateQuantity={shop.updateQuantity}
          onRemove={shop.removeProduct}
          onClear={shop.clearAll}
          onPriceChanged={shop.refreshPrices}
          previewing={shop.previewing}
          onShortage={shop.handleShortage}
          stockChanges={shop.stockChanges}
          onStockChangesAck={shop.ackStockChanged}
        />
      </WhatsappContext>
    </ShopContext>
  )
}

/** Rota-mãe das páginas da loja. */
export function ShopLayout() {
  return <ShopProvider><StoreFrame><Outlet /></StoreFrame></ShopProvider>
}

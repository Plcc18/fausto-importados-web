/**
 * Preço promocional da campanha na loja (T43). Quem calcula é a API (`prices`, contrato §5.4), com a mesma conta que
 * usa ao gravar o pedido; aqui o valor só é posto por cima do catálogo e do carrinho, na hora de mostrar.
 *
 * O preço promocional nunca é guardado: o cache do catálogo e o carrinho no `localStorage` têm sempre o preço
 * cadastrado. Assim, quando a campanha sai do ar, o preço normal volta sozinho, mesmo com a API fora.
 */
import type { CartItem, Product } from "@/lib/types"
import type { StoreCampaign } from "./types"

type PricedCampaign = Pick<StoreCampaign, "prices"> | null

function priceMap(campaign: PricedCampaign): ReadonlyMap<string, number> | null {
  return campaign?.prices?.length ? new Map(campaign.prices.map((item) => [item.productId, item.price])) : null
}

/** O preço cadastrado aparece riscado. Um valor que não é menor que ele (catálogo desatualizado) é ignorado. */
function withPrice(product: Product, price: number | undefined): Product {
  if (price === undefined || price >= product.price) return product
  return { ...product, price, originalPrice: product.price }
}

/** Sem preços promocionais, devolve a mesma lista (quem usa não re-renderiza). */
export function applyCampaignPrices(products: Product[], campaign: PricedCampaign): Product[] {
  const prices = priceMap(campaign)
  return prices ? products.map((product) => withPrice(product, prices.get(product.id))) : products
}

export function applyCampaignPricesToCart(items: CartItem[], campaign: PricedCampaign): CartItem[] {
  const prices = priceMap(campaign)
  if (!prices) return items
  return items.map((item) => {
    const product = withPrice(item.product, prices.get(item.product.id))
    return product === item.product ? item : { ...item, product }
  })
}

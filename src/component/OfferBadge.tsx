import { discountPercent } from "@/lib/pricing"
import type { Product } from "@/lib/types"
import { Badge } from "@/Shadcn-Components/ui/badge"

/** Selo da promoção: "-15%" (arredondado para baixo) ou só "Oferta" se o desconto for menor que 1%. */
export function OfferBadge({ product, className = "" }: { product: Product; className?: string }) {
  const percent = discountPercent(product)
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

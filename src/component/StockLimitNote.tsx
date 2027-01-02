import { units } from "@/lib/stock"
import type { Product } from "@/lib/types"
import { useWhatsapp } from "@/lib/whatsapp"

/** Só para quem tenta passar do que há: a loja não anuncia "última unidade". Fica num `role="status"` de quem usa. */
export function StockLimitNote({ product, available }: { product: Product; available: number }) {
  const { wantMoreLink } = useWhatsapp()
  return (
    <>
      Temos {units(available)} à pronta entrega. Quer mais?{" "}
      <a href={wantMoreLink([product.name])} target="_blank" rel="noopener noreferrer" className="inline-block py-1 font-medium text-foreground underline underline-offset-2">
        Fale com a gente no WhatsApp
      </a>
    </>
  )
}

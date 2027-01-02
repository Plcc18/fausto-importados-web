import { useEffect, useRef, useState, type ComponentProps } from "react"
import { Check, ShoppingBag } from "lucide-react"
import { isSoldOut } from "@/lib/stock"
import type { Product } from "@/lib/types"
import { Button } from "@/Shadcn-Components/ui/button"

interface AddToCartButtonProps extends Omit<ComponentProps<typeof Button>, "onClick" | "children"> {
  product: Product
  /** Quem recebe avisa o cliente (aviso na tela); aqui a confirmação é só no próprio botão. `false` = nada entrou (limite do estoque). */
  onAdd: (product: Product) => boolean
  label?: string
}

/** Botão de compra, que confirma nele mesmo: vale também onde o aviso flutuante pode ficar escondido. */
export function AddToCartButton({ product, onAdd, label = "Adicionar", ...button }: AddToCartButtonProps) {
  const [justAdded, setJustAdded] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <Button
      {...button}
      disabled={isSoldOut(product)}
      onClick={() => {
        if (!onAdd(product)) return
        setJustAdded(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setJustAdded(false), 1800)
      }}
    >
      {justAdded ? <Check className="h-4 w-4" aria-hidden="true" /> : <ShoppingBag className="h-4 w-4" aria-hidden="true" />}
      {justAdded ? "Adicionado" : label}
      <span role="status" aria-live="polite" className="sr-only">{justAdded ? "Produto adicionado à sacola" : ""}</span>
    </Button>
  )
}

export interface Product {
  concentration: string
  olfactiveFamily: string
  id: string
  name: string
  brand: string
  description: string
  price: number
  originalPrice?: number
  image: string
  category: "masculino" | "feminino" | "unissex"
  size: string
  featured?: boolean
  /** Body splash, e não perfume. O gênero continua em `category`. Ausente em cache antigo. */
  bodySplash?: boolean
  inStock: boolean
  /** Quantas unidades há, só quando restam poucas. Ver `src/lib/stock.ts`. */
  availableQuantity?: number
  /** Só chega ao painel. */
  stockQuantity?: number
  /** Data do cadastro (ISO, sem fuso). Ausente em cache antigo. */
  createdAt?: string
  /** Enviada de volta ao editar; a API só a informa a administradores. */
  version?: number
}

export interface CartItem {
  product: Product
  quantity: number
}
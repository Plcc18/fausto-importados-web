import { useMemo } from "react"
import { Link } from "react-router-dom"
import { cloudinaryUrl } from "@/lib/campaign/image"
import { GENDERS, genderPath } from "@/lib/catalogPages"
import { FROM_TOP } from "@/lib/fromTop"
import { sortProducts } from "@/lib/showcase"
import { cn } from "@/lib/utils"
import { ROUTES } from "@/routes"
import { useShop } from "./useShop"

/** Categorias da página inicial, cada uma com a foto do primeiro produto dela na ordem da loja. */
export function StoreCategories() {
  const { products, bestSellerIds } = useShop()
  const categories = useMemo(() => {
    const inStock = sortProducts(products, "relevance", { rankedIds: bestSellerIds }).filter((p) => p.inStock && p.image)
    const splash = inStock.find((p) => p.bodySplash)
    return [
      ...GENDERS.map(({ value, label }) => ({
        label, to: genderPath(value), image: inStock.find((p) => !p.bodySplash && p.category.toLowerCase() === value)?.image,
      })),
      ...(splash ? [{ label: "Body Splash", to: ROUTES.bodySplash, image: splash.image }] : []),
    ]
  }, [products, bestSellerIds])

  return (
    <nav aria-label="Categorias" className="px-4 pt-6 md:pt-10">
      <ul className={cn("mx-auto grid max-w-md gap-2 md:max-w-2xl md:gap-6", categories.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
        {categories.map(({ label, to, image }) => (
          <li key={to}>
            <Link to={to} state={FROM_TOP} className="group flex flex-col items-center gap-2 rounded-xl text-center text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm">
              {/* O fundo branco, igual ao das fotos, já reserva o lugar enquanto o catálogo não chega */}
              <span className="flex size-16 items-center justify-center overflow-hidden rounded-full border border-border bg-white shadow-sm transition-colors group-hover:border-primary/60 md:size-28">
                {image && <img src={cloudinaryUrl(image, 224)} alt="" className="size-full object-contain p-2 transition-transform duration-300 group-hover:scale-105 md:p-4" />}
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

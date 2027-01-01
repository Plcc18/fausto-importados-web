import { Route } from "react-router-dom"
import { ROUTES } from "@/routes"
import { CatalogPage } from "./CatalogPage"
import { ShopLayout } from "./ShopProvider"
import { Store } from "./Store"

/** Páginas da loja, todas dentro do mesmo estado (catálogo, campanha, carrinho e favoritos). */
export const storeRoutes = (
  <Route element={<ShopLayout />}>
    <Route path={ROUTES.home} element={<Store />} />
    <Route path={ROUTES.perfumes} element={<CatalogPage key="perfumes" page="perfumes" />} />
    <Route path={ROUTES.bodySplash} element={<CatalogPage key="bodySplash" page="bodySplash" />} />
    <Route path={ROUTES.sale} element={<CatalogPage key="sale" page="sale" />} />
    <Route path={ROUTES.search} element={<CatalogPage key="search" page="search" />} />
  </Route>
)

import { GENDERS, genderPath } from "@/lib/catalogPages"
import { ROUTES } from "@/routes"

export interface StoreMenuItem {
  label: string
  to: string
}

/** Menu da loja, igual no cabeçalho, no celular e no rodapé. Sem body splash no catálogo, o item não aparece. */
export const storeMenu = (hasBodySplash: boolean): StoreMenuItem[] => [
  { label: "Início", to: ROUTES.home },
  ...GENDERS.map(({ value, label }) => ({ label, to: genderPath(value) })),
  ...(hasBodySplash ? [{ label: "Body Splash", to: ROUTES.bodySplash }] : []),
  { label: "Promoções", to: ROUTES.sale },
]

/** Marcado também com outros filtros no endereço: `/perfumes?genero=feminino&ordem=nome` ainda é Feminino. */
export function isCurrentItem(to: string, location: { pathname: string; search: string }): boolean {
  const [path, query] = to.split("?")
  const current = new URLSearchParams(location.search)
  return path === location.pathname && [...new URLSearchParams(query)].every(([name, value]) => current.get(name) === value)
}

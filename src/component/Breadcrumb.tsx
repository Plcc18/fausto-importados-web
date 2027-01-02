import { ChevronRight, House } from "lucide-react"
import { Link } from "react-router-dom"
import { FROM_TOP } from "@/lib/fromTop"
import { ROUTES } from "@/routes"

interface BreadcrumbProps {
  /** Lista de onde o produto faz parte. */
  parent?: { label: string; to: string }
  /** A página aberta. */
  current: string
}

/**
 * Onde o cliente está, no topo das páginas da loja, com a casinha e "Início" por escrito: nem todo mundo sabe
 * que o logo leva até lá. Leve de propósito, para não se confundir com os filtros. Numa linha só: o nome comprido é cortado, e aparece inteiro no título logo abaixo.
 */
export function Breadcrumb({ parent, current }: BreadcrumbProps) {
  const separator = <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground/60" />
  return (
    <nav aria-label="Você está em">
      <ol className="flex items-center gap-2 text-sm">
        <li className="shrink-0">
          <Link
            to={ROUTES.home}
            state={FROM_TOP}
            className="flex items-center gap-1.5 rounded-sm py-2.5 font-medium text-foreground underline-offset-4 outline-none transition-colors hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <House aria-hidden="true" className="h-4 w-4 text-primary" />
            Início
          </Link>
        </li>
        {parent && (
          <li className="flex shrink-0 items-center gap-2">
            {separator}
            <Link to={parent.to} className="py-2.5 text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline">{parent.label}</Link>
          </li>
        )}
        <li className="flex min-w-0 items-center gap-2">
          {separator}
          <span aria-current="page" className="truncate text-muted-foreground">{current}</span>
        </li>
      </ol>
    </nav>
  )
}

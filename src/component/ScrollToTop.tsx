import { useLayoutEffect, useRef } from "react"
import { useLocation, useNavigationType } from "react-router-dom"
import type { FROM_TOP } from "@/lib/fromTop"

/** Página nova abre no topo. Ao voltar ou recarregar, quem devolve a posição é o navegador. */
export function ScrollToTop() {
  const { key, pathname, state } = useLocation()
  const navigationType = useNavigationType()
  const previousPath = useRef(pathname)
  useLayoutEffect(() => {
    const changedPage = previousPath.current !== pathname
    previousPath.current = pathname
    const fromTop = (state as Partial<typeof FROM_TOP> | null)?.fromTop === true
    if (navigationType !== "POP" && (changedPage || fromTop)) window.scrollTo({ top: 0, behavior: "instant" })
  }, [key, pathname, state, navigationType])
  return null
}

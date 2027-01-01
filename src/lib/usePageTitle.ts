import { useEffect } from "react"

const SITE_TITLE = "Fausto Importados"

/** Título da aba enquanto a página está na tela. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · ${SITE_TITLE}`
    return () => { document.title = SITE_TITLE }
  }, [title])
}

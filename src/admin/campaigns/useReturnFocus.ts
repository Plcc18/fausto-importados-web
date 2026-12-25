import { useRef } from "react"

/**
 * Para o `DialogContent` de um diálogo controlado (sem `DialogTrigger`): o Radix não sabe para onde devolver o foco
 * ao fechar, e quem usa o teclado volta para o começo da página. Guarda quem tinha o foco na abertura e devolve a ele.
 * Se esse elemento saiu da tela (um item removido, por exemplo), vale o comportamento do Radix.
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null)
  return {
    // chamado antes de o foco entrar no diálogo
    onOpenAutoFocus: () => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    },
    onCloseAutoFocus: (event: Event) => {
      if (!opener.current?.isConnected) return
      event.preventDefault()
      opener.current.focus()
    },
  }
}

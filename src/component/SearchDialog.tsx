import { useSyncExternalStore } from "react"
import { X } from "lucide-react"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/Shadcn-Components/ui/sheet"
import { StoreSearch } from "./StoreSearch"
import { useShop } from "./useShop"

function onViewportChange(callback: () => void) {
  window.visualViewport?.addEventListener("resize", callback)
  return () => window.visualViewport?.removeEventListener("resize", callback)
}
/** O que sobra da tela com o teclado do celular aberto, que o CSS não informa. */
const visibleHeight = () => Math.round(window.visualViewport?.height ?? window.innerHeight)

/** Busca do celular: no topo da tela, com as sugestões rolando no espaço acima do teclado. */
export function SearchDialog() {
  const { isSearchOpen, setIsSearchOpen } = useShop()
  const height = useSyncExternalStore(onViewportChange, visibleHeight)
  return (
    <Sheet open={isSearchOpen} onOpenChange={setIsSearchOpen}>
      <SheetContent side="top" className="gap-0 p-3 lg:hidden" style={{ maxHeight: height }}>
        <SheetTitle className="sr-only">Buscar produtos</SheetTitle>
        <SheetDescription className="sr-only">Digite para ver sugestões</SheetDescription>
        <StoreSearch
          inDialog
          onDone={() => setIsSearchOpen(false)}
          closeButton={(
            <SheetClose className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted">
              <X aria-hidden="true" className="h-5 w-5" />
              <span className="sr-only">Fechar a busca</span>
            </SheetClose>
          )}
        />
      </SheetContent>
    </Sheet>
  )
}

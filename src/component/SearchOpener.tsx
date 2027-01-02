import { Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { SEARCH_PLACEHOLDER } from "./searchText"

/** Parece um campo, mas abre a busca do celular no topo da tela, onde o teclado não cobre as sugestões. */
export function SearchOpener({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onClick}
      className={cn("mx-auto flex h-11 w-full max-w-md items-center gap-3 rounded-full border border-input bg-background px-5 text-left text-base text-muted-foreground shadow-xs transition-colors hover:border-primary/50 sm:mx-0 lg:hidden", className)}
    >
      <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span className="truncate">{SEARCH_PLACEHOLDER}</span>
    </button>
  )
}

import { useState } from "react"
import { Search } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { searchPath } from "@/lib/catalogPages"
import { Button } from "@/Shadcn-Components/ui/button"
import { Input } from "@/Shadcn-Components/ui/input"

/** Campo de busca da página inicial: leva os resultados para `/busca`. */
export function HomeSearch({ className = "" }: { className?: string }) {
  const navigate = useNavigate()
  const [term, setTerm] = useState("")
  return (
    <form
      role="search"
      className={`relative mx-auto w-full max-w-md ${className}`}
      onSubmit={(event) => { event.preventDefault(); navigate(searchPath(term)) }}
    >
      <Input
        type="text"
        enterKeyHint="search"
        aria-label="Buscar produtos"
        placeholder="Buscar por marca, nome ou família"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        className="h-11 rounded-full bg-background pl-5 pr-12 text-ellipsis"
      />
      <Button type="submit" size="icon" variant="ghost" aria-label="Buscar" className="absolute inset-y-0 right-1 my-auto rounded-full">
        <Search className="h-4 w-4" />
      </Button>
    </form>
  )
}

import type { ReactNode } from "react"
import {
  ArrowUpDown, Cake, Check, Cherry, ChevronDown, Citrus, Flower2, Gem, Leaf, Moon, Shield, TreePine, Waves, Wind, X,
} from "lucide-react"
import {
  FAMILIES, GENDERS, sortParam, type CatalogPageId, type CatalogParamChanges, type CatalogView, type Family,
} from "@/lib/catalogPages"
import type { PriceRange } from "@/lib/priceRanges"
import type { SortKey } from "@/lib/showcase"
import { cn } from "@/lib/utils"
import { Badge } from "@/Shadcn-Components/ui/badge"
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator,
} from "@/Shadcn-Components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/Shadcn-Components/ui/popover"
import { useUrlText } from "./useUrlText"

const FAMILY_ICONS: Record<Family, typeof Leaf> = {
  floral: Flower2, amadeirado: TreePine, citrico: Citrus, oriental: Moon, aquatico: Waves, frutado: Cherry,
  gourmand: Cake, aromatico: Leaf, fougere: Wind, chipre: Shield, couro: Gem,
}

const SORT_LABELS: Record<SortKey, string> = {
  discount: "Maior desconto",
  relevance: "Relevância",
  best_sellers: "Mais vendidos",
  newest: "Novidades",
  price_asc: "Menor preço",
  price_desc: "Maior preço",
  name: "Nome (A–Z)",
}

const pill = (active: boolean) => cn(
  "flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all",
  active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-transparent text-foreground hover:border-primary/50",
)
const labelOf = (options: readonly { value: string; label: string }[], value: string | null) =>
  options.find((option) => option.value === value)?.label

/** Faixa de preço por extenso, com vírgula nos centavos. */
const priceLabel = ({ min, max }: CatalogView) => `R$ ${min ?? 0} — R$ ${max ?? "∞"}`.replaceAll(".", ",")

interface CatalogFiltersProps {
  page: CatalogPageId
  view: CatalogView
  params: URLSearchParams
  /** Sem vendas para classificar (ou sem resposta da API), "Mais vendidos" não teria efeito. */
  hasBestSellers: boolean
  /** A página tem perfumes e body splash: dá para ver só os body splash. */
  hasBothKinds: boolean
  /** "Presente" e "Luxo", com as faixas ajustadas no painel. */
  priceShortcuts: { label: string; range: PriceRange }[]
  /** `typing`: o "voltar" não passa por cada pedaço digitado. */
  onChange: (changes: CatalogParamChanges, typing?: boolean) => void
}

/** Ordenação e filtros das páginas de produtos. */
export function CatalogFilters({ page, view, params, hasBestSellers, hasBothKinds, priceShortcuts, onChange }: CatalogFiltersProps) {
  const sortOptions = (Object.keys(SORT_LABELS) as SortKey[])
    .filter((key) => (key !== "best_sellers" || hasBestSellers) && (key !== "discount" || page === "sale"))
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <button className={pill(sortParam(view.sort, page) !== null)}>
            <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
            {SORT_LABELS[view.sort]}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-48 p-1.5" align="start">
          {sortOptions.map((key) => (
            <button key={key} onClick={() => onChange({ ordem: sortParam(key, page) })}
              className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors", view.sort === key ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {view.sort === key && <Check className="h-3.5 w-3.5 shrink-0" />}
              {SORT_LABELS[key]}
            </button>
          ))}
        </PopoverContent>
      </Popover>

      {(hasBothKinds || view.bodySplash) && (
        <button aria-pressed={view.bodySplash} onClick={() => onChange({ tipo: view.bodySplash ? null : "body-splash" })} className={pill(view.bodySplash)}>
          Body Splash
        </button>
      )}

      <Popover>
        <PopoverTrigger asChild>
          <button className={pill(view.gender !== null)}>
            {labelOf(GENDERS, view.gender) ?? "Gênero"}
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-44 p-1.5" align="start">
          <Command><CommandList><CommandGroup>
            {[{ value: null, label: "Todos" }, ...GENDERS].map(({ value, label }) => (
              <CommandItem key={label} onSelect={() => onChange({ genero: value })} className="gap-2 rounded-lg">
                <Check className={cn("h-4 w-4", view.gender === value ? "opacity-100" : "opacity-0")} />
                {label}
              </CommandItem>
            ))}
          </CommandGroup></CommandList></Command>
        </PopoverContent>
      </Popover>

      <Popover>
        <PopoverTrigger asChild>
          <button className={pill(view.family !== null)}>
            {labelOf(FAMILIES, view.family) ?? "Família Olfativa"}
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-52 p-1.5" align="start">
          <Command>
            <CommandInput placeholder="Buscar..." className="h-9" />
            <CommandList>
              <CommandEmpty>Nenhuma encontrada.</CommandEmpty>
              <CommandGroup>
                <CommandItem onSelect={() => onChange({ familia: null })} className="gap-2 rounded-lg">
                  <Check className={cn("h-4 w-4", view.family === null ? "opacity-100" : "opacity-0")} />
                  Todas as famílias
                </CommandItem>
                <CommandSeparator className="my-1" />
                {FAMILIES.map(({ value, label }) => {
                  const Icon = FAMILY_ICONS[value]
                  return (
                    <CommandItem key={value} onSelect={() => onChange({ familia: value })} className="gap-2 rounded-lg">
                      <Check className={cn("h-4 w-4", view.family === value ? "opacity-100" : "opacity-0")} />
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      {label}
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <Popover>
        <PopoverTrigger asChild>
          <button className={pill(view.min !== null || view.max !== null)}>
            {view.min === null && view.max === null ? "Preço" : priceLabel(view)}
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-4" align="start">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm font-medium">Faixa de Preço</span>
            <button className="text-xs text-muted-foreground transition-colors hover:text-foreground" onClick={() => onChange({ min: null, max: null })}>Limpar</button>
          </div>
          <div className="flex items-center gap-2">
            <PriceInput label="Mínimo" placeholder="0" value={params.get("min") ?? ""} onChange={(min) => onChange({ min }, true)} />
            <span className="mt-5 text-muted-foreground">—</span>
            <PriceInput label="Máximo" placeholder="∞" value={params.get("max") ?? ""} onChange={(max) => onChange({ max }, true)} />
          </div>
        </PopoverContent>
      </Popover>

      {priceShortcuts.map(({ label, range: { min, max } }) => {
        const active = view.min === min && view.max === max
        return (
          <button key={label} aria-pressed={active} className={pill(active)}
            onClick={() => onChange(active ? { min: null, max: null } : { min: min?.toString() ?? null, max: max?.toString() ?? null })}>
            {label}
          </button>
        )
      })}
    </div>
  )
}

function PriceInput({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  const { draft, setDraft } = useUrlText(value, onChange)
  return (
    <label className="flex-1">
      <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
      <input type="number" min="0" placeholder={placeholder} value={draft} onChange={(e) => setDraft(e.target.value)}
        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
    </label>
  )
}

/** Filtros ligados, cada um com o botão de tirar. */
export function ActiveFilterTags({ view, onChange }: Pick<CatalogFiltersProps, "view" | "onChange">) {
  const tag = (label: ReactNode, name: string, changes: CatalogParamChanges) => (
    <Badge variant="secondary" className="gap-1.5 rounded-full py-1.5 pl-3 pr-1.5">
      {label}
      <button aria-label={`Tirar o filtro ${name}`} onClick={() => onChange(changes)} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20">
        <X className="h-3 w-3" />
      </button>
    </Badge>
  )
  return (
    <div className="flex flex-wrap items-center gap-2">
      {view.bodySplash && tag("Body Splash", "Body Splash", { tipo: null })}
      {view.gender && tag(labelOf(GENDERS, view.gender), "gênero", { genero: null })}
      {view.family && tag(labelOf(FAMILIES, view.family), "família olfativa", { familia: null })}
      {(view.min !== null || view.max !== null) && tag(priceLabel(view), "preço", { min: null, max: null })}
    </div>
  )
}

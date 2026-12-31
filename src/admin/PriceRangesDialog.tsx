import { useEffect, useState } from "react"
import { Loader2, SlidersHorizontal } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/Shadcn-Components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/Shadcn-Components/ui/dialog"
import { Input } from "@/Shadcn-Components/ui/input"
import { Label } from "@/Shadcn-Components/ui/label"
import { API_URL } from "@/lib/api"
import { authFetch } from "@/lib/auth"
import { HttpError } from "@/lib/httpErrors"
import { parsePriceRanges, type PriceRange } from "@/lib/priceRanges"

const PRICE_RANGES_URL = `${API_URL}/api/admin/price-ranges`

const RANGES = [
  { key: "gift", label: "Presente" },
  { key: "luxury", label: "Luxo" },
] as const
const BOUNDS = [
  { key: "min", label: "Mínimo (R$)", empty: "Sem mínimo" },
  { key: "max", label: "Máximo (R$)", empty: "Sem máximo" },
] as const

type Field = `${(typeof RANGES)[number]["key"]}.${(typeof BOUNDS)[number]["key"]}`
type Form = Record<Field, string>

const text = (value: number | null) => (value === null ? "" : String(value))
const bound = (value: string) => (value === "" ? null : Number(value))
const range = (form: Form, key: "gift" | "luxury"): PriceRange => ({ min: bound(form[`${key}.min`]), max: bound(form[`${key}.max`]) })

/** Botão "Faixas de preço" e a janela que ajusta os botões "Presente" e "Luxo" da loja. */
export function PriceRangesDialog() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Faixas de preço
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Faixas de preço</DialogTitle>
          <DialogDescription>
            O que os botões “Presente” e “Luxo” da loja mostram. Deixe um lado vazio para não ter limite. Sem produto na faixa, o botão não aparece.
          </DialogDescription>
        </DialogHeader>
        {/* montado só com a janela aberta: cada abertura lê os valores atuais */}
        <PriceRangesForm onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function PriceRangesForm({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState<Form | null>(null)
  const [version, setVersion] = useState<number | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [fields, setFields] = useState<Record<string, string>>({})

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const res = await authFetch(PRICE_RANGES_URL, { signal: controller.signal })
        if (!res.ok) throw new HttpError(res.status)
        const body = (await res.json()) as { version?: number | null }
        const ranges = parsePriceRanges(body)
        if (!ranges) throw new Error("Resposta inesperada das faixas de preço")
        if (controller.signal.aborted) return
        setForm({
          "gift.min": text(ranges.gift.min), "gift.max": text(ranges.gift.max),
          "luxury.min": text(ranges.luxury.min), "luxury.max": text(ranges.luxury.max),
        })
        setVersion(body.version ?? null)
      } catch {
        if (!controller.signal.aborted) setLoadFailed(true)
      }
    })()
    return () => controller.abort()
  }, [attempt])

  const reload = () => { setForm(null); setLoadFailed(false); setAttempt((n) => n + 1) }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form || saving) return
    setSaving(true)
    setProblem(null)
    setFields({})
    try {
      const res = await authFetch(PRICE_RANGES_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gift: range(form, "gift"), luxury: range(form, "luxury"), version }),
      })
      if (res.ok) {
        toast.success("Faixas de preço salvas. A loja mostra a mudança em até 1 minuto.")
        onClose()
        return
      }
      if (res.status === 409) {
        setProblem("As faixas foram alteradas em outro lugar. Os valores atuais foram carregados: refaça a mudança.")
        reload()
        return
      }
      const body = (await res.json().catch(() => null)) as { fields?: { field: string; message: string }[] } | null
      const refused = Object.fromEntries((Array.isArray(body?.fields) ? body.fields : []).map((f) => [f.field, f.message]))
      setFields(refused)
      setProblem(Object.keys(refused).length > 0 ? "Confira os campos destacados." : "Não foi possível salvar. Tente novamente.")
    } catch {
      setProblem("Não conseguimos confirmar com o servidor. Verifique a conexão e tente de novo.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      {loadFailed ? (
        <div className="space-y-3 py-4 text-center text-sm">
          <p>Não foi possível carregar as faixas.</p>
          <Button type="button" variant="outline" size="sm" onClick={reload}>Tentar de novo</Button>
        </div>
      ) : !form ? (
        <p role="status" className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Carregando...
        </p>
      ) : RANGES.map(({ key, label }) => (
        <fieldset key={key} className="space-y-2">
          <legend className="text-sm font-semibold">{label}</legend>
          <div className="grid grid-cols-2 gap-3">
            {BOUNDS.map((side) => {
              const name: Field = `${key}.${side.key}`
              const error = fields[name]
              return (
                <div key={name} className="space-y-1.5">
                  <Label htmlFor={name}>{side.label}</Label>
                  <Input
                    id={name}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min={0}
                    placeholder={side.empty}
                    value={form[name]}
                    aria-invalid={!!error}
                    aria-describedby={error ? `${name}-erro` : undefined}
                    onChange={(e) => setForm({ ...form, [name]: e.target.value })}
                  />
                  {error && <p id={`${name}-erro`} className="text-xs text-destructive">{error}</p>}
                </div>
              )
            })}
          </div>
        </fieldset>
      ))}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" disabled={!form || saving}>{saving ? "Salvando..." : "Salvar"}</Button>
      </DialogFooter>
    </form>
  )
}

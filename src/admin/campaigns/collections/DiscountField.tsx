import { useId } from "react"
import { Input } from "@/Shadcn-Components/ui/input"
import type { DiscountDraft } from "@/admin/campaigns/collections/discountDraft"
import { selectClass } from "@/admin/campaigns/content/selectClass"

/** Tipo e valor de um desconto. O rótulo é lido por leitores de tela; quem usa mostra o texto visível, se precisar. */
export function DiscountField({
  label,
  emptyLabel,
  discount,
  error,
  onChange,
}: {
  /** Ex.: `Desconto da coleção 1`. */
  label: string
  /** O que vale sem desconto aqui (ex.: "Sem desconto"). */
  emptyLabel: string
  discount: DiscountDraft
  error?: string
  onChange: (discount: DiscountDraft) => void
}) {
  const errorId = useId()
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={label}
          className={selectClass}
          value={discount.type}
          onChange={(e) => {
            const type = e.target.value as DiscountDraft["type"]
            // 20% e R$ 20 são coisas bem diferentes: o valor não passa de um tipo para o outro
            onChange({ type, value: "" })
          }}
        >
          <option value="">{emptyLabel}</option>
          <option value="PERCENT">Porcentagem (%)</option>
          <option value="FIXED">Valor em reais (R$)</option>
        </select>
        {discount.type && (
          <Input
            aria-label={`${label}: ${discount.type === "PERCENT" ? "porcentagem" : "valor em reais"}`}
            autoComplete="off"
            inputMode={discount.type === "PERCENT" ? "numeric" : "decimal"}
            placeholder={discount.type === "PERCENT" ? "Ex.: 20" : "Ex.: 15,00"}
            className="w-28"
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            value={discount.value}
            onChange={(e) => onChange({ ...discount, value: e.target.value })}
          />
        )}
      </div>
      {error && <p id={errorId} className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

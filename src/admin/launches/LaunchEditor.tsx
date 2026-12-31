import { useState } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/Shadcn-Components/ui/button"
import { CollectionProducts } from "@/admin/campaigns/collections/CollectionProducts"
import { MAX_COLLECTION_PRODUCTS } from "@/admin/campaigns/collections/collectionsDraft"
import { ProductPicker } from "@/admin/campaigns/collections/ProductPicker"
import { TextField } from "@/admin/campaigns/content/TextField"
import type { Product } from "@/lib/types"
import type { LaunchInput } from "@/admin/launches/api"

/** Formulário de uma novidade: nome, se aparece na loja e os produtos, na ordem. */
export function LaunchEditor({
  initial,
  products,
  errors,
  saving,
  onSave,
  onCancel,
}: {
  initial: LaunchInput
  /** Produtos ativos da loja. */
  products: readonly Product[]
  errors: Record<string, string>
  saving: boolean
  onSave: (input: LaunchInput) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [picking, setPicking] = useState(false)
  const set = (patch: Partial<LaunchInput>) => setDraft((value) => ({ ...value, ...patch }))
  const byId = new Map(products.map((p) => [p.id, p]))

  return (
    <form
      className="space-y-5 rounded-xl border border-border p-4"
      onSubmit={(e) => { e.preventDefault(); if (!saving) onSave(draft) }}
    >
      <TextField
        label="Nome da novidade"
        value={draft.title}
        placeholder="Ex.: Coleção Body Splash"
        error={errors.title}
        hint="Aparece sobre os produtos na página inicial. Até 60 caracteres."
        onChange={(title) => set({ title })}
      />

      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-primary" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} />
        Mostrar na loja
      </label>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Produtos ({draft.productIds.length} de até {MAX_COLLECTION_PRODUCTS})</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Escolher produtos
          </Button>
        </div>
        {errors.productIds && <p role="alert" className="text-sm text-destructive">{errors.productIds}</p>}
        {draft.productIds.length === 0 ? (
          <p className="text-sm text-muted-foreground">Novidade sem produtos não aparece na loja.</p>
        ) : (
          <CollectionProducts ids={draft.productIds} byId={byId} errors={{}} path="productIds" onChange={(productIds) => set({ productIds })} />
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancelar</Button>
        <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
      </div>

      {picking && (
        <ProductPicker
          title={draft.title.trim() || "Nova novidade"}
          products={products}
          current={draft.productIds}
          onAdd={(ids) => { set({ productIds: [...draft.productIds, ...ids] }); setPicking(false) }}
          onClose={() => setPicking(false)}
        />
      )}
    </form>
  )
}

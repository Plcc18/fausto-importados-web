import type { ReactNode } from "react"
import { ArrowRight, ChevronDown } from "lucide-react"
import { Link } from "react-router-dom"
import { FROM_TOP } from "@/lib/fromTop"
import type { SectionLook } from "@/lib/sectionLook"
import { cn } from "@/lib/utils"

/**
 * Moldura de uma seção com visual próprio: fundo escuro (também com a loja no tema claro) e a arte, sem passar para as
 * seções vizinhas. A altura é a do conteúdo; a arte fica acima dos cards, com a altura dela: cobrindo a seção inteira,
 * seria ampliada conforme a lista cresce e ficaria escondida atrás dos cards.
 */
export function SpecialSection({ look, toggle, children }: {
  look: SectionLook
  /** Abre e fecha a lista no lugar. Sem ela (tudo já à vista), o botão leva à página da coleção. */
  toggle?: { open: boolean; controls: string; onClick: () => void }
  children: ReactNode
}) {
  const action = "flex min-h-11 items-center gap-3 font-medium uppercase tracking-wide text-primary hover:underline"
  return (
    <div data-testid="secao-especial" className="dark relative isolate -mx-4 overflow-hidden bg-background px-4 pb-10 pt-[64vw] text-foreground sm:pt-[46vw] md:py-14">
      <div
        aria-hidden="true"
        data-testid="arte-da-secao"
        // `lighten` e a máscara: a arte se dissolve no fundo, sem emenda
        className="pointer-events-none absolute right-0 top-0 -z-10 aspect-[4/3] w-full bg-cover bg-right mix-blend-lighten mask-intersect [mask-image:linear-gradient(to_top,transparent,black_16%,black_88%,transparent),linear-gradient(to_right,transparent,black_20%)] sm:aspect-[2/1] md:aspect-[1672/941] md:w-[62%] md:max-w-4xl"
        style={{ backgroundImage: `url("${look.image}")` }}
      />
      {children}
      <div className="mx-auto mt-8 flex max-w-4xl items-center gap-4 md:mt-10 md:gap-8">
        <span aria-hidden="true" className="h-px flex-1 bg-primary/50" />
        {toggle ? (
          <button type="button" aria-expanded={toggle.open} aria-controls={toggle.controls} onClick={toggle.onClick} className={action}>
            {toggle.open ? "Mostrar menos" : look.more.label}
            <ChevronDown aria-hidden="true" className={cn("h-5 w-5 transition-transform", toggle.open && "rotate-180")} />
          </button>
        ) : (
          <Link to={look.more.href} state={FROM_TOP} className={action}>
            {look.more.label}
            <ArrowRight aria-hidden="true" className="h-5 w-5" />
          </Link>
        )}
        <span aria-hidden="true" className="h-px flex-1 bg-primary/50" />
      </div>
    </div>
  )
}

/** Etiqueta, título com uma palavra em dourado e frase. */
export function SpecialHeading({ look, title, id }: { look: SectionLook; title: string; id: string }) {
  const at = title.toLowerCase().indexOf(look.highlight.toLowerCase())
  const end = at + look.highlight.length
  return (
    <>
      <p className="w-fit rounded-full border border-primary px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">{look.eyebrow}</p>
      <h2 id={id} className="mt-3 font-serif text-4xl font-medium tracking-tight text-balance wrap-anywhere md:text-5xl lg:text-6xl">
        {at < 0 ? title : <>{title.slice(0, at)}<span className="text-primary">{title.slice(at, end)}</span>{title.slice(end)}</>}
      </h2>
      <p className="mt-3 text-base md:text-lg">{look.text}</p>
      <span aria-hidden="true" className="mt-4 block h-px w-28 bg-primary" />
    </>
  )
}

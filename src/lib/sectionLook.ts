import { cn } from "@/lib/utils"
import { ROUTES } from "@/routes"

/** Visual próprio de uma seção da página inicial. Os produtos, o título e os botões continuam os da seção. */
export interface SectionLook {
  /** Arte ao fundo, só nesta seção. O lado esquerdo e a base somem no escuro, atrás do texto e dos cards. */
  image: string
  eyebrow: string
  /** Palavra do título em dourado. */
  highlight: string
  text: string
  more: { label: string; href: string }
}

const FERRARI: SectionLook = {
  image: "/colecao-ferrari.webp",
  eyebrow: "Coleção especial",
  highlight: "Ferrari",
  text: "Elegância, velocidade e personalidade.",
  more: { label: "Explorar coleção", href: `${ROUTES.search}?q=Ferrari` },
}

/** Por enquanto só a Ferrari, pelo nome da novidade no painel. */
export const launchLook = (title: string): SectionLook | undefined => (/\bferrari\b/i.test(title) ? FERRARI : undefined)

/** Quantos produtos aparecem antes de "Explorar coleção" abrir o resto. */
export const SPECIAL_PREVIEW_SIZE = 8

/** Largura de cada card: até 4 cabem numa fileira só; com mais, a última fileira fica centralizada. No celular, 2 colunas. */
export const specialCardWidth = (count: number) =>
  cn("w-[calc(50%-0.375rem)]", count === 3 ? "md:w-[calc((100%-1.5rem)/3)]" : count > 4 ? "md:w-[calc((100%-1.5rem)/3)] lg:w-[calc((100%-2.25rem)/4)]" : "md:w-[calc((100%-2.25rem)/4)]")

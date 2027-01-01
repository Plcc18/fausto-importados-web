import { RefreshCw, ShieldCheck, Truck } from "lucide-react"
import { Link } from "react-router-dom"
import { ROUTES } from "@/routes"

const STEPS = [
  { title: "Escolha", text: "Adicione ao carrinho os perfumes que quiser." },
  { title: "Envie pelo WhatsApp", text: "O pedido vai pronto na mensagem, com os produtos e o total." },
  { title: "Combine e receba", text: "Acertamos com você o pagamento, em até 12x no cartão, e a entrega." },
]

/** "Como comprar", na página inicial. */
export function HowToBuy() {
  return (
    <section aria-labelledby="como-comprar" className="border-y border-border bg-muted/30 px-4 py-12 md:py-16">
      <div className="mx-auto max-w-5xl">
        <h2 id="como-comprar" className="text-center font-serif text-2xl font-medium tracking-tight md:text-3xl">Como comprar</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="flex gap-4 md:flex-col md:items-center md:text-center">
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground">{i + 1}</span>
              <div>
                <h3 className="font-medium">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <ul className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm">
          <li className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="h-4 w-4 text-primary" />100% Original</li>
          <li className="flex items-center gap-2"><Truck aria-hidden="true" className="h-4 w-4 text-primary" />Envio Seguro</li>
          <li className="flex items-center gap-2">
            <RefreshCw aria-hidden="true" className="h-4 w-4 text-primary" />
            <Link to={ROUTES.terms} className="underline underline-offset-4 hover:text-primary">Troca em até 7 dias</Link>
          </li>
        </ul>
      </div>
    </section>
  )
}

import { useNavigate } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/Shadcn-Components/ui/button"
import { ROUTES } from "@/routes"
import { usePageTitle } from "@/lib/usePageTitle"

export function Privacidade() {
  usePageTitle("Política de Privacidade")
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-4 px-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <span className="font-serif text-lg font-medium tracking-tight">Fausto</span>
            <span className="ml-1 text-xs uppercase tracking-[0.25em] text-muted-foreground">Importados</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-serif text-3xl font-medium tracking-tight">Política de Privacidade</h1>
        <p className="mt-2 text-sm text-muted-foreground">Última atualização: janeiro de 2027</p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-foreground/80">
          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">1. Informações que coletamos</h2>
            <ul className="mt-3 space-y-2 pl-4">
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">No pedido:</strong> nome, número de WhatsApp, forma de pagamento preferida, produtos escolhidos e valor total. O site não pede dados de cartão.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">No atendimento:</strong> o que você nos informar pelo WhatsApp para combinar pagamento e entrega, como o endereço.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">Na navegação:</strong> dados técnicos, como endereço IP, página visitada, localização aproximada, navegador e tipo de aparelho, usados para proteger o site e medir as visitas.</span>
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">2. Como usamos suas informações</h2>
            <p>
              Usamos esses dados para registrar e entregar o seu pedido, falar com você sobre ele,
              responder dúvidas, acompanhar as vendas da loja, proteger o site contra abusos e
              melhorar o seu funcionamento. Só enviaremos promoções e novidades com o seu
              consentimento.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">3. Com quem compartilhamos</h2>
            <p>
              Não vendemos nem alugamos seus dados. Compartilhamos apenas o necessário com:
            </p>
            <ul className="mt-3 space-y-2 pl-4">
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">WhatsApp:</strong> por onde o pedido é enviado e o atendimento acontece.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">Empresas de tecnologia:</strong> que hospedam o site, as imagens e o banco de dados da loja. Elas podem guardar os dados fora do Brasil.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">Entrega e pagamento:</strong> transportadoras e serviços de pagamento, quando necessários para concluir a sua compra.</span>
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">4. Cookies e dados no seu aparelho</h2>
            <p>
              O carrinho, os favoritos e o tema ficam guardados no seu próprio aparelho. Veja os detalhes na{" "}
              <a href={ROUTES.cookies} className="underline underline-offset-4 hover:text-foreground">Política de Cookies</a>.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">5. Por quanto tempo guardamos</h2>
            <p>
              Guardamos os dados dos pedidos enquanto forem necessários para o atendimento, o
              controle das vendas e o cumprimento de obrigações legais. Você pode pedir a exclusão,
              e manteremos apenas o que a lei exigir.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">6. Segurança</h2>
            <p>
              Adotamos medidas técnicas e organizacionais para proteger suas informações, como
              conexão segura (HTTPS) em todas as páginas e acesso aos pedidos restrito à nossa
              equipe.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">7. Seus direitos (LGPD)</h2>
            <p>
              A Lei Geral de Proteção de Dados (Lei nº 13.709/2018) garante a você, entre outros
              direitos, confirmar se tratamos seus dados, acessá-los, corrigi-los, pedir a exclusão
              e retirar um consentimento. Para isso, fale conosco pelo WhatsApp.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">8. Alterações nesta política</h2>
            <p>
              Esta política pode ser atualizada. A data da última versão fica no início da página.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">9. Contato</h2>
            <p>
              A responsável pelos dados é a Fausto Importados, de Redenção, Ceará, Brasil. Para
              falar sobre privacidade, use o WhatsApp ou os canais disponíveis na página principal.
            </p>
          </section>
        </div>
      </main>

      <footer className="mt-16 border-t border-border px-4 py-8 text-center text-xs text-muted-foreground">
        © 2026 Fausto Importados. Todos os direitos reservados. — Redenção, Ceará, Brasil.
      </footer>
    </div>
  )
}

import { useNavigate } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/Shadcn-Components/ui/button"
import { usePageTitle } from "@/lib/usePageTitle"

export function Cookies() {
  usePageTitle("Política de Cookies")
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
        <h1 className="font-serif text-3xl font-medium tracking-tight">Política de Cookies</h1>
        <p className="mt-2 text-sm text-muted-foreground">Última atualização: janeiro de 2027</p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-foreground/80">
          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">1. Resumo</h2>
            <p>
              Ao navegar e comprar nesta loja, você não recebe cookies nossos, nem de publicidade.
              Para a loja funcionar, guardamos algumas informações no seu próprio aparelho,
              explicadas abaixo.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">2. O que são cookies e armazenamento local</h2>
            <p>
              Cookies são pequenos arquivos que um site grava no navegador e recebe de volta a cada
              visita. O armazenamento local também fica no navegador, mas não é enviado
              automaticamente ao site: serve para a página lembrar informações, como o seu carrinho.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">3. O que fica guardado no seu aparelho</h2>
            <ul className="mt-3 space-y-2 pl-4">
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">Carrinho:</strong> os produtos e as quantidades que você escolheu.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">Favoritos:</strong> os produtos que você marcou com o coração.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">Tema:</strong> a sua escolha entre claro e escuro.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                <span><strong className="text-foreground">Catálogo e campanhas:</strong> uma cópia dos produtos, das seções da página inicial e da campanha no ar, para a loja abrir mais rápido.</span>
              </li>
            </ul>
            <p className="mt-3">
              Essas informações são necessárias para a loja funcionar como você espera e não são
              usadas para anúncios.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">4. Cookie de acesso</h2>
            <p>
              O único cookie da loja é o que mantém conectado quem entra com e-mail e senha, acesso
              usado pela nossa equipe. Ele é essencial para a segurança, dura no máximo 30 dias e é
              apagado ao sair. Quem só navega ou compra não o recebe.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">5. Medição de visitas</h2>
            <p>
              Usamos as ferramentas de medição da Vercel, empresa que hospeda o site, para saber
              quantas visitas recebemos e se as páginas abrem rápido. Elas registram dados como
              página visitada, site de origem, localização aproximada, navegador e tipo de aparelho.
              Em vez de um cookie de identificação, a Vercel usa um código temporário, trocado a
              cada 24 horas. Não usamos esses dados para anúncios.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">6. Como apagar</h2>
            <p>
              Você pode apagar tudo nas configurações do navegador, na opção de limpar dados do
              site. O carrinho, os favoritos e o tema escolhido serão perdidos. Os pedidos já
              enviados não são afetados.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">7. Se isso mudar</h2>
            <p>
              Se passarmos a usar cookies de publicidade ou outros que dependam da sua autorização,
              pediremos a sua escolha antes de ativá-los e atualizaremos esta página.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-base font-semibold text-foreground">8. Contato</h2>
            <p>
              Para dúvidas, fale conosco pelo WhatsApp ou pelos canais disponíveis na página
              principal.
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

import { Separator } from "@/Shadcn-Components/ui/separator"
import { Link } from "react-router-dom"
import { ROUTES } from "@/routes"
import { FROM_TOP } from "@/lib/fromTop"
import { formatWhatsapp, useWhatsapp } from "@/lib/whatsapp"
import { storeMenu } from "./storeMenu"

/** Rodapé das páginas da loja. */
export function StoreFooter({ hasBodySplash }: { hasBodySplash: boolean }) {
  const { number } = useWhatsapp()
  return (
    <footer className="border-t border-border bg-linear-to-b from-background to-muted/30 px-4 py-20">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-12 grid-cols-2 lg:grid-cols-4 lg:gap-8">
          <div className="col-span-2 lg:col-span-1">
            <Link to={ROUTES.home} state={FROM_TOP}><span className="font-serif text-2xl font-medium tracking-tight">Fausto</span><span className="block text-[10px] uppercase tracking-[0.35em] text-muted-foreground mt-0.5">Importados</span></Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">Curadoria de fragrâncias importadas 100% originais. Autenticidade garantida desde 2024.</p>
            <div className="mt-6 flex gap-3">
              <a href="https://www.instagram.com/faustoimportados/" className="flex h-9 w-9 items-center justify-center rounded-full border border-border transition-colors hover:bg-muted" target="_blank" rel="noopener noreferrer" title="Instagram">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" /></svg>
              </a>
              <a href={`https://wa.me/${number}`} className="flex h-9 w-9 items-center justify-center rounded-full border border-border transition-colors hover:bg-muted" target="_blank" rel="noopener noreferrer" title="WhatsApp">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.52 3.48A11.75 11.75 0 0012.01 0C5.39 0 .01 5.38 0 12c0 2.11.55 4.17 1.6 5.99L0 24l6.18-1.62A11.93 11.93 0 0012.01 24c6.62 0 12-5.38 12-12 0-3.2-1.25-6.21-3.49-8.52zM12 21.82c-1.85 0-3.66-.5-5.23-1.45l-.37-.22-3.67.96.98-3.58-.24-.37A9.77 9.77 0 012.2 12C2.2 6.6 6.6 2.2 12 2.2c2.62 0 5.09 1.02 6.95 2.88A9.77 9.77 0 0121.8 12c0 5.4-4.4 9.82-9.8 9.82zm5.39-7.36c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.46-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.48-.5-.67-.51-.17-.01-.37-.01-.57-.01-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.11 3.22 5.12 4.52.72.31 1.28.5 1.72.64.72.23 1.37.2 1.88.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z" /></svg>
              </a>
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider">Navegue</h4>
            <nav className="mt-6 flex flex-col gap-3 text-sm text-muted-foreground">
              {storeMenu(hasBodySplash).map(({ label, to }) => (
                <Link key={to} to={to} state={FROM_TOP} className="w-fit transition-colors hover:text-foreground">{label}</Link>
              ))}
            </nav>
          </div>
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider">Atendimento</h4>
            <div className="mt-6 space-y-4 text-sm">
              <div><p className="font-medium">WhatsApp</p><a href={`https://wa.me/${number}`} target="_blank" className="text-muted-foreground">{formatWhatsapp(number)}</a></div>
              <div><p className="font-medium">Horário</p><p className="text-muted-foreground">Seg - Dom: 7h às 22h</p></div>
            </div>
          </div>
        </div>
        <Separator className="my-12" />
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <p className="text-xs text-muted-foreground">© 2026 Fausto Importados. Todos os direitos reservados.</p>
          <div className="flex items-center gap-6 text-xs text-muted-foreground">
            <Link to={ROUTES.terms} className="transition-colors hover:text-foreground">Termos de Uso</Link>
            <Link to={ROUTES.privacy} className="transition-colors hover:text-foreground">Privacidade</Link>
            <Link to={ROUTES.cookies} className="transition-colors hover:text-foreground">Cookies</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

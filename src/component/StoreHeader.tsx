import { useState, type ReactNode } from "react"
import { Heart, Menu, Search, ShoppingBag } from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/Shadcn-Components/ui/sheet"
import { cn } from "@/lib/utils"
import { ThemeToggle } from "@/component/ThemeToggle"
import { AuthMenu } from "@/component/AuthMenu"
import { ROUTES } from "@/routes"
import { StoreTopBar } from "./StoreTopBar"
import { FROM_TOP } from "@/lib/fromTop"
import { isCurrentItem, storeMenu } from "./storeMenu"

interface StoreHeaderProps {
  hasBodySplash: boolean
  favoritesCount: number
  cartCount: number
  /** Campo de busca do computador. No celular, o ícone abre a busca por cima da página (`onOpenSearch`). */
  search?: ReactNode
  onOpenSearch: () => void
  onOpenFavorites: () => void
  onOpenCart: () => void
}

/** Cabeçalho fixo da loja: faixa superior, menu (com a versão de celular), marca, busca, tema, conta, favoritos e carrinho. */
export function StoreHeader({ hasBodySplash, favoritesCount, cartCount, search, onOpenSearch, onOpenFavorites, onOpenCart }: StoreHeaderProps) {
  const location = useLocation()
  const menu = storeMenu(hasBodySplash).map((item) => ({ ...item, isCurrent: isCurrentItem(item.to, location) }))
  // Só o cabeçalho usa: o menu do celular fecha depois de qualquer escolha
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  // Só ao aumentar: abrir a loja com favoritos guardados, ou tirar um, não comemora nada
  const [previousFavorites, setPreviousFavorites] = useState(favoritesCount)
  const [favoriteAdded, setFavoriteAdded] = useState(false)
  if (favoritesCount !== previousFavorites) {
    setPreviousFavorites(favoritesCount)
    setFavoriteAdded(favoritesCount > previousFavorites)
  }

  return (
    // com campanha, quase opaco: o banner e as imagens passam por trás e podiam apagar o texto do cabeçalho
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur-xl supports-backdrop-filter:bg-background/60 [[data-campaign-theme]_&]:supports-backdrop-filter:bg-background/90">
      <StoreTopBar />
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="flex h-16 items-center justify-between gap-4 md:h-20">
          {/* Mobile Menu */}
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <button className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-muted lg:hidden">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Menu</span>
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-75 p-0">
              <SheetHeader className="sr-only"><SheetTitle>Menu de navegação</SheetTitle></SheetHeader>
              <div className="flex flex-col">
                <div className="border-b border-border p-6">
                  <span className="font-serif text-xl font-medium tracking-tight">Fausto</span>
                  <span className="block text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Importados</span>
                </div>
                <nav className="flex flex-col p-4">
                  {menu.map(({ label, to, isCurrent }) => (
                    <Link key={to} to={to} state={FROM_TOP} aria-current={isCurrent ? "page" : undefined} onClick={() => setIsMobileMenuOpen(false)}
                      className={cn('rounded-lg px-4 py-3 text-left text-sm font-medium transition-colors', isCurrent ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                      {label}
                    </Link>
                  ))}
                </nav>
                <div className="border-t border-border p-4">
                  <ThemeToggle withLabel className="h-11 w-full justify-start gap-3 rounded-lg" />
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Brand + Nav */}
          <div className="flex items-center gap-8">
            <Link to={ROUTES.home} state={FROM_TOP} className="group flex flex-col items-center transition-opacity hover:opacity-80 md:items-start">
              <span className="font-serif text-xl font-medium tracking-tight">Fausto</span>
              <span className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Importados</span>
            </Link>
            <nav className="hidden items-center gap-1 lg:flex">
              {menu.map(({ label, to, isCurrent }) => (
                <Link key={to} to={to} state={FROM_TOP} aria-current={isCurrent ? "page" : undefined}
                  // entre 1024 e 1279 px falta espaço para a busca; as páginas têm "Início" no topo
                  className={cn(to === ROUTES.home && 'hidden xl:block', 'whitespace-nowrap rounded-full px-3 py-2 xl:px-4 text-sm font-medium transition-all duration-200', isCurrent ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                  {label}
                </Link>
              ))}
            </nav>
          </div>

          {search && <div className="hidden min-w-0 max-w-sm flex-1 lg:block">{search}</div>}

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button onClick={onOpenSearch} aria-label="Buscar produtos" aria-haspopup="dialog"
              className="flex h-9 items-center rounded-full border border-border px-3 text-foreground transition-all duration-200 hover:border-primary/50 hover:bg-muted lg:hidden">
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <ThemeToggle className="hidden lg:inline-flex" />
            <AuthMenu />
            <button onClick={onOpenFavorites}
              className="relative flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-sm font-medium text-foreground transition-all duration-200 hover:border-primary/50 hover:bg-muted"
              title="Meus favoritos"
              // o número visível entra no nome, para quem usa leitor de tela ouvir quantos são
              aria-label={favoritesCount > 0 ? `Meus favoritos (${favoritesCount})` : 'Meus favoritos'}
              aria-haspopup="dialog">
              {/* A `key` refaz o coração a cada mudança: o pulso (e o anel, ao adicionar) mostra que o produto chegou aqui */}
              <span key={favoritesCount} className="relative flex">
                {favoriteAdded && <span data-testid="favorite-added" className="absolute -inset-1 animate-ping rounded-full bg-red-500/60 [animation-iteration-count:1] fill-mode-forwards motion-reduce:hidden" />}
                <Heart className={cn('relative h-4 w-4', favoritesCount > 0 && 'fill-red-500 text-red-500', favoriteAdded && 'animate-in zoom-in-50 duration-500')} aria-hidden="true" />
              </span>
              {favoritesCount > 0 && <span className="text-xs">{favoritesCount}</span>}
            </button>
            <button onClick={onOpenCart}
              // no celular, sem itens, só há o ícone
              aria-label={cartCount > 0 ? `Sacola, ${cartCount} ${cartCount === 1 ? 'item' : 'itens'}` : 'Sacola'}
              aria-haspopup="dialog"
              className={cn('group relative flex items-center gap-2 rounded-full border px-3 py-2 transition-all duration-300', cartCount > 0 ? 'border-primary bg-primary text-primary-foreground shadow-lg hover:shadow-xl hover:scale-[1.02]' : 'border-border bg-transparent text-foreground hover:border-primary/50 hover:bg-muted')}>
              <div className="relative">
                <ShoppingBag className={cn('h-4.5 w-4.5 transition-transform duration-300', cartCount > 0 ? 'group-hover:scale-110' : '')} />
                {cartCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-background/50 opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-background" />
                  </span>
                )}
              </div>
              {cartCount > 0 ? (
                <div className="flex items-center gap-2">
                  {/* A `key` refaz o elemento a cada mudança, e o pulso mostra que o carrinho recebeu o produto */}
                  <span key={cartCount} className="animate-in zoom-in-50 text-sm font-semibold duration-300">{cartCount}</span>
                  <span className="hidden text-xs opacity-80 sm:block">{cartCount === 1 ? 'item' : 'itens'}</span>
                </div>
              ) : (
                <span className="hidden text-sm font-medium sm:block">Sacola</span>
              )}
              {cartCount > 0 && (
                <div className="hidden items-center gap-1 border-l border-background/30 pl-2 md:flex">
                  <span className="text-xs font-medium opacity-90">Ver</span>
                  <svg className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}

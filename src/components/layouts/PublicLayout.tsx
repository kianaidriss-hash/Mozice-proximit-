import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Building2, Car, Heart, Home, LogOut, Menu, Moon, Sun, UtensilsCrossed, X, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/AuthContext';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { label: 'Accueil', path: '/', icon: Home },
  { label: 'Hôtels', path: '/hotels', icon: Building2 },
  { label: 'Appartements', path: '/apartments', icon: Home },
  { label: 'Restaurants', path: '/restaurants', icon: UtensilsCrossed },
  { label: 'Voitures', path: '/cars', icon: Car },
  { label: 'À proximité', path: '/nearby', icon: Heart },
];

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  return { dark, toggle: () => setDark((value) => !value) };
}

export function PublicLayout() {
  const { user, profile, signOut, isAdmin, isPro } = useAuth();
  const [open, setOpen] = useState(false);
  const { dark, toggle } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 md:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" />
            </span>
            <span className="font-heading text-lg font-extrabold tracking-tight">Mozice</span>
          </Link>

          <nav className="ml-4 hidden flex-1 items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/favorites"
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )
              }
            >
              Favoris
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggle} aria-label="Changer de thème" className="hidden md:inline-flex">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2 px-2">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
                        {initials(profile?.first_name, profile?.last_name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-28 truncate text-sm font-medium md:inline">
                      {profile?.first_name ?? 'Mon compte'}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="truncate">{profile?.email ?? user.email}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isPro && (
                    <DropdownMenuItem onClick={() => navigate('/pro')}>
                      <LayoutDashboard className="mr-2 h-4 w-4" /> Espace professionnel
                    </DropdownMenuItem>
                  )}
                  {isAdmin && (
                    <DropdownMenuItem onClick={() => navigate('/admin')}>
                      <ShieldCheck className="mr-2 h-4 w-4" /> Administration
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => navigate('/favorites')}>
                    <Heart className="mr-2 h-4 w-4" /> Mes favoris
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => void signOut()}>
                    <LogOut className="mr-2 h-4 w-4" /> Déconnexion
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Button variant="ghost" asChild className="hidden md:inline-flex">
                  <Link to="/login">Connexion</Link>
                </Button>
                <Button asChild className="hidden md:inline-flex">
                  <Link to="/register">Inscription professionnelle</Link>
                </Button>
              </>
            )}

            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Ouvrir le menu">
                  {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72 bg-card p-0">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <div className="flex flex-col gap-1 p-4 pt-12">
                  {NAV_ITEMS.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-12 items-center gap-3 rounded-md px-3 text-sm font-medium',
                          isActive ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted',
                        )
                      }
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </NavLink>
                  ))}
                  <NavLink
                    to="/favorites"
                    onClick={() => setOpen(false)}
                    className="flex min-h-12 items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-muted"
                  >
                    <Heart className="h-4 w-4" /> Favoris
                  </NavLink>
                  <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                    {user ? (
                      <>
                        {isPro && (
                          <Button variant="secondary" asChild onClick={() => setOpen(false)}>
                            <Link to="/pro">Espace professionnel</Link>
                          </Button>
                        )}
                        {isAdmin && (
                          <Button variant="secondary" asChild onClick={() => setOpen(false)}>
                            <Link to="/admin">Administration</Link>
                          </Button>
                        )}
                        <Button variant="ghost" onClick={() => void signOut()}>
                          Déconnexion
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button variant="secondary" asChild onClick={() => setOpen(false)}>
                          <Link to="/login">Connexion</Link>
                        </Button>
                        <Button asChild onClick={() => setOpen(false)}>
                          <Link to="/register">Inscription professionnelle</Link>
                        </Button>
                      </>
                    )}
                    <Button variant="ghost" onClick={toggle} className="justify-start gap-2">
                      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                      {dark ? 'Mode clair' : 'Mode sombre'}
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-border bg-card">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 md:grid-cols-4 md:px-6">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Building2 className="h-4 w-4" />
              </span>
              <span className="font-heading text-base font-extrabold">Mozice</span>
            </div>
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              Hôtels, appartements, restaurants et location de voitures à portée de clic. Trouvez et réservez tout au
              même endroit.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Explorer</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link to="/hotels" className="hover:text-foreground">Hôtels</Link></li>
              <li><Link to="/apartments" className="hover:text-foreground">Appartements</Link></li>
              <li><Link to="/restaurants" className="hover:text-foreground">Restaurants</Link></li>
              <li><Link to="/cars" className="hover:text-foreground">Location de voitures</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">Professionnels</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link to="/register" className="hover:text-foreground">Publier mes annonces</Link></li>
              <li><Link to="/login" className="hover:text-foreground">Espace professionnel</Link></li>
              <li><Link to="/legal" className="hover:text-foreground">Conditions générales</Link></li>
              <li><Link to="/legal#privacy" className="hover:text-foreground">Politique de confidentialité</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Mozice. Tous droits réservés.
        </div>
      </footer>
    </div>
  );
}

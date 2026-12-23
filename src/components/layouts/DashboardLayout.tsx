import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Building2, ChevronRight, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { Soft3DIcon } from '@/components/common/Soft3DIcon';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface DashboardNavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  badge?: number;
  end?: boolean;
}

interface DashboardLayoutProps {
  children: ReactNode;
  navItems: DashboardNavItem[];
  spaceLabel: string;
  spaceName: string;
  subtitle?: string;
  breadcrumb: string;
  headerActions?: ReactNode;
}

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  return { dark, toggle: () => setDark((value) => !value) };
}

function SidebarContent({
  navItems,
  spaceLabel,
  spaceName,
  subtitle,
  onNavigate,
}: {
  navItems: DashboardNavItem[];
  spaceLabel: string;
  spaceName: string;
  subtitle?: string;
  onNavigate?: () => void;
}) {
  const { profile, signOut } = useAuth();
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-4 py-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
          <Building2 className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-heading text-sm font-extrabold leading-tight">{spaceName}</p>
          <p className="truncate text-[11px] text-sidebar-foreground/60">{spaceLabel}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex min-h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                  : 'text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              )
            }
          >
            <Soft3DIcon icon={item.icon} size="xs" tone="primary" />
            <span className="flex-1 truncate">{item.label}</span>
            {item.badge ? (
              <Badge className="h-5 min-w-5 justify-center rounded-full bg-sidebar-primary px-1.5 text-[10px] text-sidebar-primary-foreground">
                {item.badge}
              </Badge>
            ) : null}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="mb-2 flex items-center gap-2.5 px-1">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-sidebar-accent text-[11px] font-semibold text-sidebar-accent-foreground">
              {initials(profile?.first_name, profile?.last_name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">
              {profile ? `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim() || 'Compte' : 'Compte'}
            </p>
            <p className="truncate text-[11px] text-sidebar-foreground/60">{subtitle ?? profile?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <LogOut className="h-4 w-4" /> Déconnexion
        </button>
      </div>
    </div>
  );
}

export function DashboardLayout({
  children,
  navItems,
  spaceLabel,
  spaceName,
  subtitle,
  breadcrumb,
  headerActions,
}: DashboardLayoutProps) {
  const [open, setOpen] = useState(false);
  const { dark, toggle } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="hidden w-64 shrink-0 md:block">
        <div className="fixed inset-y-0 left-0 w-64">
          <SidebarContent navItems={navItems} spaceLabel={spaceLabel} spaceName={spaceName} subtitle={subtitle} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-card px-4 md:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Ouvrir le menu">
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 border-0 bg-sidebar p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarContent
                navItems={navItems}
                spaceLabel={spaceLabel}
                spaceName={spaceName}
                subtitle={subtitle}
                onNavigate={() => setOpen(false)}
              />
            </SheetContent>
          </Sheet>

          <div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
            <Link to="/" className="hidden shrink-0 text-muted-foreground hover:text-foreground md:inline">
              {spaceName}
            </Link>
            <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground md:inline" />
            <span className="truncate font-medium">{breadcrumb}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {headerActions}
            <Button variant="ghost" size="icon" onClick={toggle} aria-label="Changer de thème">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={() => navigate('/')} aria-label="Retour au site">
              <Building2 className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

import { Outlet } from 'react-router-dom';
import { CalendarClock, LayoutDashboard, Settings, ShieldCheck, Tag, Users } from 'lucide-react';
import { DashboardLayout, type DashboardNavItem } from '@/components/layouts/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';

const NAV: DashboardNavItem[] = [
  { label: 'Tableau de bord', path: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Gestion utilisateurs', path: '/admin/users', icon: Users },
  { label: 'Annonces & modération', path: '/admin/listings', icon: Tag },
  { label: 'Abonnements & licences', path: '/admin/subscriptions', icon: CalendarClock },
  { label: 'Paramètres plateforme', path: '/admin/settings', icon: Settings },
];

export function AdminShell() {
  const { profile } = useAuth();
  return (
    <DashboardLayout
      navItems={NAV}
      spaceLabel="Super Admin"
      spaceName="Mozice Admin"
      subtitle={profile?.email ?? undefined}
      breadcrumb="Administration"
      headerActions={
        <span className="hidden items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary md:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5" /> Accès super administrateur
        </span>
      }
    >
      <Outlet />
    </DashboardLayout>
  );
}

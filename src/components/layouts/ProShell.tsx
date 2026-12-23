import { Outlet } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CreditCard,
  Image,
  LayoutDashboard,
  Lock,
  MessageSquare,
  PlusCircle,
  Settings,
  Star,
  Store,
  Tag,
} from 'lucide-react';
import { DashboardLayout, type DashboardNavItem } from '@/components/layouts/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';

const NAV: DashboardNavItem[] = [
  { label: "Vue d'ensemble", path: '/pro', icon: LayoutDashboard, end: true },
  { label: 'Mon profil professionnel', path: '/pro/profile', icon: Store },
  { label: 'Mes annonces', path: '/pro/listings', icon: Tag },
  { label: 'Ajouter une annonce', path: '/pro/listings/new', icon: PlusCircle },
  { label: 'Galerie photos', path: '/pro/gallery', icon: Image },
  { label: 'Messagerie', path: '/pro/messages', icon: MessageSquare },
  { label: 'Avis clients', path: '/pro/reviews', icon: Star },
  { label: 'Statistiques', path: '/pro/stats', icon: BarChart3 },
  { label: 'Abonnement', path: '/pro/subscription', icon: CalendarClock },
  { label: 'Historique des paiements', path: '/pro/payments', icon: CreditCard },
  { label: 'Notifications', path: '/pro/notifications', icon: Bell },
  { label: 'Paramètres', path: '/pro/settings', icon: Settings },
  { label: 'Sécurité', path: '/pro/security', icon: Lock },
];

export function ProShell() {
  const { profile } = useAuth();
  return (
    <DashboardLayout
      navItems={NAV}
      spaceLabel="Espace Partenaire"
      spaceName="Mozice Pro"
      subtitle={profile?.email ?? undefined}
      breadcrumb="Espace professionnel"
    >
      <Outlet />
    </DashboardLayout>
  );
}

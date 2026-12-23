import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  Home,
  Hotel,
  RefreshCw,
  Tag,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { logAdminAction } from '@/services/api';
import { CATEGORY_LABEL } from '@/lib/constants';
import { formatCompact, formatCurrency, formatDate, formatDateTime } from '@/lib/format';
import type { Json } from '@/types/database.types';
import type { AccountType, Payment, Subscription } from '@/types/types';

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  succeeded: 'Réussi',
  failed: 'Échoué',
  pending: 'En attente',
};

const PAYMENT_STATUS_CLASS: Record<string, string> = {
  succeeded: 'bg-primary/12 text-primary',
  failed: 'bg-destructive/12 text-destructive',
  pending: 'bg-warning/15 text-warning',
};

interface ListingRow {
  id: string;
  title: string;
  category: AccountType;
  city: string | null;
  status: string;
  created_at: string;
  owner_id: string;
  business_name: string | null;
}

interface PaymentRow {
  id: string;
  amount: number;
  currency: string;
  status: Payment['status'];
  paid_at: string | null;
  created_at: string;
  plan_name: string | null;
}

interface SubscriptionRow {
  id: string;
  status: Subscription['status'];
  expires_at: string;
}

interface BusinessRow {
  id: string;
  account_type: AccountType;
}

const SERVICE_COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
];

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<BusinessRow[]>([]);
  const [profiles, setProfiles] = useState<{ id: string; role: string }[]>([]);
  const [listings, setListings] = useState<ListingRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [listingCounts, setListingCounts] = useState({ total: 0, pending: 0 });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ListingRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [businessRes, profileRes, listingRes, subscriptionRes, paymentRes, totalListingRes, pendingListingRes] =
        await Promise.all([
          supabase.from('businesses').select('id, account_type').limit(5000),
          supabase.from('profiles').select('id, role').limit(5000),
          supabase
            .from('listings')
            .select('id, title, category, city, status, created_at, owner_id, businesses!listings_business_id_fkey(name)')
            .order('created_at', { ascending: false })
            .limit(1000),
          supabase.from('subscriptions').select('id, status, expires_at').limit(5000),
          supabase
            .from('payments')
            .select('id, amount, currency, status, paid_at, created_at, subscription_plans!payments_plan_id_fkey(name)')
            .order('created_at', { ascending: false })
            .limit(2000),
          supabase.from('listings').select('id', { count: 'exact', head: true }),
          supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        ]);

      const firstError =
        businessRes.error ??
        profileRes.error ??
        listingRes.error ??
        subscriptionRes.error ??
        paymentRes.error ??
        totalListingRes.error ??
        pendingListingRes.error;
      if (firstError) throw firstError;

      setListingCounts({ total: totalListingRes.count ?? 0, pending: pendingListingRes.count ?? 0 });

      setBusinesses(Array.isArray(businessRes.data) ? (businessRes.data as BusinessRow[]) : []);
      setProfiles(Array.isArray(profileRes.data) ? profileRes.data : []);
      setListings(
        (Array.isArray(listingRes.data) ? listingRes.data : []).map((row) => {
          const { businesses: business, ...listing } = row as unknown as ListingRow & {
            businesses: { name: string } | null;
          };
          return { ...listing, business_name: business?.name ?? null };
        }),
      );
      setSubscriptions(Array.isArray(subscriptionRes.data) ? (subscriptionRes.data as SubscriptionRow[]) : []);
      setPayments(
        (Array.isArray(paymentRes.data) ? paymentRes.data : []).map((row) => {
          const { subscription_plans: plan, ...payment } = row as unknown as PaymentRow & {
            subscription_plans: { name: string } | null;
          };
          return { ...payment, plan_name: plan?.name ?? null };
        }),
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const now = Date.now();
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();
    const weekAhead = now + 7 * 86400000;

    const countType = (type: AccountType) => businesses.filter((row) => row.account_type === type).length;
    const succeeded = payments.filter((row) => row.status === 'succeeded');

    return {
      totalUsers: profiles.filter((row) => row.role !== 'admin').length,
      hotels: countType('hotel'),
      apartments: countType('apartment'),
      restaurants: countType('restaurant'),
      carRentals: countType('car_rental'),
      totalListings: listingCounts.total,
      pendingListings: listingCounts.pending,
      activeSubscriptions: subscriptions.filter(
        (row) => row.status === 'active' && new Date(row.expires_at).getTime() > now,
      ).length,
      expiredSubscriptions: subscriptions.filter((row) => new Date(row.expires_at).getTime() <= now).length,
      trialUsers: subscriptions.filter(
        (row) => row.status === 'trial' && new Date(row.expires_at).getTime() > now,
      ).length,
      monthlyRevenue: succeeded
        .filter((row) => row.paid_at && new Date(row.paid_at).getTime() >= monthStart)
        .reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
      yearlyRevenue: succeeded
        .filter((row) => row.paid_at && new Date(row.paid_at).getTime() >= yearStart)
        .reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
      succeededPayments: succeeded.length,
      failedPayments: payments.filter((row) => row.status === 'failed').length,
      expiringSoon: subscriptions.filter((row) => {
        const expires = new Date(row.expires_at).getTime();
        return (row.status === 'active' || row.status === 'trial') && expires > now && expires <= weekAhead;
      }).length,
    };
  }, [businesses, profiles, listings, subscriptions, payments, listingCounts]);

  const serviceData = useMemo(
    () => [
      { name: 'Hôtels', value: stats.hotels },
      { name: 'Appartements', value: stats.apartments },
      { name: 'Restaurants', value: stats.restaurants },
      { name: 'Location de voitures', value: stats.carRentals },
    ],
    [stats],
  );

  const revenueSeries = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; revenue: number }[] = [];
    for (let index = 5; index >= 0; index -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
      buckets.push({
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
        label: new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(date),
        revenue: 0,
      });
    }
    payments.forEach((payment) => {
      if (payment.status !== 'succeeded') return;
      const raw = payment.paid_at ?? payment.created_at;
      if (!raw) return;
      const date = new Date(raw);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const bucket = buckets.find((item) => item.key === key);
      if (bucket) bucket.revenue += Number(payment.amount ?? 0);
    });
    return buckets.map((bucket) => ({ mois: bucket.label, revenus: bucket.revenue }));
  }, [payments]);

  const pendingListings = useMemo(
    () => listings.filter((row) => row.status === 'pending').slice(0, 6),
    [listings],
  );

  const latestPayments = useMemo(() => payments.slice(0, 6), [payments]);

  const logAction = useCallback(
    async (action: string, targetId: string, details: Json) => {
      if (!user?.id) return;
      await logAdminAction({ adminId: user.id, action, targetType: 'listing', targetId, details });
    },
    [user],
  );

  const approveListing = async (listing: ListingRow) => {
    setBusyId(listing.id);
    try {
      const { error: updateError } = await supabase
        .from('listings')
        .update({ status: 'published', rejection_reason: null, updated_at: new Date().toISOString() })
        .eq('id', listing.id);
      if (updateError) throw updateError;
      await logAction('listing.approved', listing.id, { title: listing.title });
      toast.success('Annonce validée et publiée.');
      await load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const rejectListing = async () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      toast.error('Le motif de rejet est obligatoire.');
      return;
    }
    setRejecting(true);
    try {
      const reason = rejectReason.trim();
      const { error: updateError } = await supabase
        .from('listings')
        .update({ status: 'rejected', rejection_reason: reason, updated_at: new Date().toISOString() })
        .eq('id', rejectTarget.id);
      if (updateError) throw updateError;

      const { error: notificationError } = await supabase.from('notifications').insert({
        user_id: rejectTarget.owner_id,
        title: 'Annonce rejetée',
        body: `Votre annonce « ${rejectTarget.title} » a été rejetée. Motif : ${reason}`,
        type: 'listing',
        link: '/pro/listings',
      });
      if (notificationError) console.error('Notification insert failed', notificationError.message);

      await logAction('listing.rejected', rejectTarget.id, { title: rejectTarget.title, reason });
      toast.success('Annonce rejetée et professionnel notifié.');
      setRejectTarget(null);
      setRejectReason('');
      await load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setRejecting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[0, 1, 2, 3, 4].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[0, 1, 2, 3, 4].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full md:col-span-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Tableau de bord administrateur</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Vue consolidée de l'activité de la marketplace Mozice : utilisateurs, annonces, abonnements et revenus.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button variant="outline" onClick={() => void load()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
          <Button asChild>
            <Link to="/admin/listings">
              Modérer les annonces
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger le tableau de bord.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Utilisateurs" value={stats.totalUsers} hint="Hors administrateurs" icon={Users} tone="primary" />
        <StatCard label="Hôtels" value={stats.hotels} hint="Fiches professionnelles" icon={Hotel} />
        <StatCard label="Appartements" value={stats.apartments} hint="Fiches professionnelles" icon={Home} />
        <StatCard label="Restaurants" value={stats.restaurants} hint="Fiches professionnelles" icon={UtensilsCrossed} />
        <StatCard label="Agences de location" value={stats.carRentals} hint="Fiches professionnelles" icon={Car} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Annonces" value={stats.totalListings} hint="Toutes catégories" icon={Tag} />
        <StatCard
          label="En attente"
          value={stats.pendingListings}
          hint="À modérer"
          icon={Clock}
          tone={stats.pendingListings > 0 ? 'warning' : 'default'}
        />
        <StatCard label="Abonnements actifs" value={stats.activeSubscriptions} hint="En cours de validité" icon={CheckCircle2} tone="primary" />
        <StatCard label="Abonnements expirés" value={stats.expiredSubscriptions} hint="À relancer" icon={XCircle} tone="destructive" />
        <StatCard label="Essais gratuits" value={stats.trialUsers} hint="Professionnels en essai" icon={CalendarClock} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="Revenus mensuels"
          value={formatCurrency(stats.monthlyRevenue)}
          hint="Mois en cours"
          icon={Wallet}
          tone="primary"
        />
        <StatCard
          label="Revenus annuels"
          value={formatCurrency(stats.yearlyRevenue)}
          hint="Année en cours"
          icon={TrendingUp}
        />
        <StatCard label="Transactions réussies" value={stats.succeededPayments} hint="Depuis le lancement" icon={CreditCard} />
        <StatCard
          label="Transactions échouées"
          value={stats.failedPayments}
          hint="À vérifier"
          icon={AlertTriangle}
          tone={stats.failedPayments > 0 ? 'destructive' : 'default'}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="min-w-0 border-border shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Répartition par service</CardTitle>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="w-full min-w-0 overflow-hidden">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={serviceData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={2}
                    stroke="hsl(var(--card))"
                  >
                    {serviceData.map((entry, index) => (
                      <Cell key={entry.name} fill={SERVICE_COLORS[index % SERVICE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend layout="horizontal" wrapperStyle={{ paddingTop: 8 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 border-border shadow-card md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Revenus des 6 derniers mois</CardTitle>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="w-full min-w-0 overflow-hidden">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={revenueSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="mois" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                    width={56}
                    tickFormatter={(value) => formatCompact(Number(value))}
                  />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Legend layout="horizontal" wrapperStyle={{ paddingTop: 8 }} />
                  <Area
                    type="monotone"
                    dataKey="revenus"
                    name="Revenus"
                    stroke="hsl(var(--primary))"
                    fill="hsl(var(--primary))"
                    fillOpacity={0.15}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="min-w-0 border-border shadow-card md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
            <CardTitle className="min-w-0 text-base">Annonces en attente de validation</CardTitle>
            <Button asChild variant="ghost" size="sm" className="shrink-0">
              <Link to="/admin/listings">
                Tout voir
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="min-w-0 p-0 pb-2">
            {pendingListings.length === 0 ? (
              <div className="px-4 pb-4">
                <EmptyState
                  title="Aucune annonce en attente"
                  description="Toutes les annonces soumises ont été traitées. Les nouvelles demandes apparaîtront ici."
                  icon={CheckCircle2}
                />
              </div>
            ) : (
              <div className="min-w-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Titre</th>
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Professionnel</th>
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Catégorie</th>
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Ville</th>
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Soumission</th>
                      <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingListings.map((listing) => (
                      <tr key={listing.id} className="border-b border-border last:border-0">
                        <td className="whitespace-nowrap max-w-[220px] px-4 py-3">
                          <span className="block truncate font-medium">{listing.title}</span>
                        </td>
                        <td className="whitespace-nowrap max-w-[180px] px-4 py-3">
                          <span className="block truncate text-muted-foreground">{listing.business_name ?? '—'}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {CATEGORY_LABEL[listing.category]}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{listing.city ?? '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {formatDate(listing.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              disabled={busyId === listing.id}
                              onClick={() => void approveListing(listing)}
                            >
                              Valider
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === listing.id}
                              onClick={() => {
                                setRejectTarget(listing);
                                setRejectReason('');
                              }}
                            >
                              Rejeter
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-4">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
              <CardTitle className="min-w-0 text-base">Dernières transactions</CardTitle>
              <Button asChild variant="ghost" size="sm" className="shrink-0">
                <Link to="/admin/subscriptions">Détail</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {latestPayments.length === 0 ? (
                <p className="text-xs text-pretty text-muted-foreground">Aucune transaction enregistrée.</p>
              ) : (
                latestPayments.map((payment) => (
                  <div key={payment.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {formatCurrency(Number(payment.amount), payment.currency)}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {payment.plan_name ?? 'Abonnement'} · {formatDateTime(payment.paid_at ?? payment.created_at)}
                      </p>
                    </div>
                    <Badge className={`shrink-0 ${PAYMENT_STATUS_CLASS[payment.status] ?? 'bg-muted text-muted-foreground'}`}>
                      {PAYMENT_STATUS_LABEL[payment.status] ?? payment.status}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Alertes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link
                to="/admin/listings"
                className="flex items-center justify-between gap-3 rounded-md p-2 transition-colors hover:bg-accent"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0 text-warning" />
                  <span className="truncate text-sm">Annonces en attente</span>
                </span>
                <span className="tabular shrink-0 text-sm font-semibold">{stats.pendingListings}</span>
              </Link>
              <Link
                to="/admin/subscriptions"
                className="flex items-center justify-between gap-3 rounded-md p-2 transition-colors hover:bg-accent"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CalendarClock className="h-4 w-4 shrink-0 text-warning" />
                  <span className="truncate text-sm">Abonnements expirant sous 7 jours</span>
                </span>
                <span className="tabular shrink-0 text-sm font-semibold">{stats.expiringSoon}</span>
              </Link>
              <Link
                to="/admin/subscriptions"
                className="flex items-center justify-between gap-3 rounded-md p-2 transition-colors hover:bg-accent"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                  <span className="truncate text-sm">Paiements échoués</span>
                </span>
                <span className="tabular shrink-0 text-sm font-semibold">{stats.failedPayments}</span>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTarget(null);
            setRejectReason('');
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rejeter l'annonce</DialogTitle>
            <DialogDescription className="text-pretty">
              Indiquez le motif du rejet. Le professionnel recevra une notification contenant ce motif.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-reason">Motif du rejet</Label>
            <Textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Ex. photos manquantes, description incomplète, adresse non conforme…"
              rows={4}
            />
            <p className="text-[11px] text-muted-foreground">Ce champ est obligatoire.</p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setRejectTarget(null);
                setRejectReason('');
              }}
            >
              Annuler
            </Button>
            <Button variant="destructive" disabled={rejecting} onClick={() => void rejectListing()}>
              {rejecting ? 'Rejet en cours…' : "Confirmer le rejet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

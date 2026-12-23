import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  Gift,
  Pencil,
  Plus,
  RefreshCw,
  ShieldOff,
  Wallet,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import {
  fetchAllPlans,
  fetchAllSubscriptions,
  grantFreePeriod,
  logAdminAction,
  suspendSubscription,
  updatePlan,
} from '@/services/api';
import {
  ACCOUNT_TYPES,
  BILLING_PERIOD_LABEL,
  CATEGORY_LABEL,
  SUBSCRIPTION_STATUS_LABEL,
} from '@/lib/constants';
import { daysLeft, formatCurrency, formatDate } from '@/lib/format';
import type { Json } from '@/types/database.types';
import type {
  AccountType,
  BillingPeriod,
  Payment,
  Subscription,
  SubscriptionPlan,
} from '@/types/types';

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

const SUBSCRIPTION_STATUS_CLASS: Record<string, string> = {
  trial: 'bg-warning/15 text-warning',
  active: 'bg-primary/12 text-primary',
  expired: 'bg-destructive/12 text-destructive',
  suspended: 'bg-muted text-muted-foreground',
  cancelled: 'bg-muted text-muted-foreground',
};

type SubRow = Subscription & { business_name: string | null; plan_name: string | null };
type PaymentRow = Payment & { business_name: string | null; plan_name: string | null; billing_period: string | null };

interface PlanForm {
  name: string;
  accountType: AccountType;
  billingPeriod: BillingPeriod;
  price: string;
  currency: string;
  trialDays: string;
  isActive: boolean;
  chariowProductId: string;
  chariowCheckoutUrl: string;
}

const EMPTY_PLAN_FORM: PlanForm = {
  name: '',
  accountType: 'hotel',
  billingPeriod: 'monthly',
  price: '',
  currency: 'XAF',
  trialDays: '14',
  isActive: true,
  chariowProductId: '',
  chariowCheckoutUrl: '',
};

function maskLicense(value: string | null | undefined): string {
  if (!value) return '—';
  if (value.length <= 10) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export default function AdminSubscriptionsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [licenses, setLicenses] = useState<Map<string, string>>(new Map());

  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [planForm, setPlanForm] = useState<PlanForm>(EMPTY_PLAN_FORM);
  const [savingPlan, setSavingPlan] = useState(false);

  const [grantTarget, setGrantTarget] = useState<SubRow | null>(null);
  const [grantDays, setGrantDays] = useState('30');
  const [granting, setGranting] = useState(false);

  const [suspendTarget, setSuspendTarget] = useState<SubRow | null>(null);
  const [suspending, setSuspending] = useState(false);

  const [paymentFilter, setPaymentFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [planRows, subRows, paymentRes, licenseRes] = await Promise.all([
        fetchAllPlans(),
        fetchAllSubscriptions(),
        supabase
          .from('payments')
          .select('*, businesses!payments_business_id_fkey(name), subscription_plans!payments_plan_id_fkey(name, billing_period)')
          .order('created_at', { ascending: false })
          .limit(300),
        supabase.from('user_licenses').select('business_id, license_key').limit(500),
      ]);
      if (paymentRes.error) throw paymentRes.error;
      if (licenseRes.error) throw licenseRes.error;

      setPlans(Array.isArray(planRows) ? planRows : []);
      setSubscriptions(Array.isArray(subRows) ? subRows : []);
      setPayments(
        (Array.isArray(paymentRes.data) ? paymentRes.data : []).map((row) => {
          const { businesses, subscription_plans, ...payment } = row as unknown as Payment & {
            businesses: { name: string } | null;
            subscription_plans: { name: string; billing_period: string } | null;
          };
          return {
            ...payment,
            business_name: businesses?.name ?? null,
            plan_name: subscription_plans?.name ?? null,
            billing_period: subscription_plans?.billing_period ?? null,
          };
        }),
      );

      const licenseMap = new Map<string, string>();
      (Array.isArray(licenseRes.data) ? licenseRes.data : []).forEach((row) => {
        const license = row as { business_id: string; license_key: string };
        if (license.business_id && license.license_key) licenseMap.set(license.business_id, license.license_key);
      });
      setLicenses(licenseMap);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const logAction = useCallback(
    async (action: string, targetType: string, targetId: string, details: Json) => {
      if (!user?.id) return;
      await logAdminAction({ adminId: user.id, action, targetType, targetId, details });
    },
    [user],
  );

  const stats = useMemo(() => {
    const now = Date.now();
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const succeeded = payments.filter((row) => row.status === 'succeeded');
    return {
      active: subscriptions.filter((row) => row.status === 'active' && new Date(row.expires_at).getTime() > now).length,
      trial: subscriptions.filter((row) => row.status === 'trial' && new Date(row.expires_at).getTime() > now).length,
      expired: subscriptions.filter(
        (row) => row.status === 'expired' || new Date(row.expires_at).getTime() <= now,
      ).length,
      suspended: subscriptions.filter((row) => row.status === 'suspended').length,
      monthlyRevenue: succeeded
        .filter((row) => row.paid_at && new Date(row.paid_at).getTime() >= monthStart)
        .reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
    };
  }, [subscriptions, payments]);

  const paymentSummary = useMemo(() => {
    const succeeded = payments.filter((row) => row.status === 'succeeded');
    const failed = payments.filter((row) => row.status === 'failed');
    return {
      succeededTotal: succeeded.reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
      succeededCount: succeeded.length,
      failedTotal: failed.reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
      failedCount: failed.length,
    };
  }, [payments]);

  const filteredPayments = useMemo(
    () => (paymentFilter === 'all' ? payments : payments.filter((row) => row.status === paymentFilter)),
    [payments, paymentFilter],
  );

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm(EMPTY_PLAN_FORM);
    setPlanDialogOpen(true);
  };

  const openEditPlan = (plan: SubscriptionPlan) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name,
      accountType: plan.account_type,
      billingPeriod: plan.billing_period,
      price: String(plan.price),
      currency: plan.currency,
      trialDays: String(plan.trial_days),
      isActive: plan.is_active,
      chariowProductId: plan.chariow_product_id ?? '',
      chariowCheckoutUrl: plan.chariow_checkout_url ?? '',
    });
    setPlanDialogOpen(true);
  };

  const savePlan = async () => {
    if (!planForm.name.trim()) {
      toast.error('Le nom du plan est obligatoire.');
      return;
    }
    const price = Number(planForm.price);
    if (!Number.isFinite(price) || price < 0) {
      toast.error('Le prix doit être un nombre positif.');
      return;
    }
    setSavingPlan(true);
    try {
      const payload = {
        name: planForm.name.trim(),
        account_type: planForm.accountType,
        billing_period: planForm.billingPeriod,
        price,
        currency: planForm.currency.trim().toUpperCase() || 'XAF',
        trial_days: Math.max(0, Number(planForm.trialDays) || 0),
        is_active: planForm.isActive,
        chariow_product_id: planForm.chariowProductId.trim() || null,
        chariow_checkout_url: planForm.chariowCheckoutUrl.trim() || null,
      };

      if (editingPlan) {
        await updatePlan(editingPlan.id, payload);
        await logAction('plan.updated', 'subscription_plan', editingPlan.id, payload);
        toast.success('Plan mis à jour.');
      } else {
        const { data, error: insertError } = await supabase
          .from('subscription_plans')
          .insert(payload)
          .select('id')
          .maybeSingle();
        if (insertError) throw insertError;
        await logAction('plan.created', 'subscription_plan', data?.id ?? payload.name, payload);
        toast.success('Plan créé.');
      }
      setPlanDialogOpen(false);
      setEditingPlan(null);
      await load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingPlan(false);
    }
  };

  const confirmGrant = async () => {
    if (!grantTarget) return;
    const days = Number(grantDays);
    if (!Number.isFinite(days) || days <= 0) {
      toast.error('Indiquez un nombre de jours supérieur à zéro.');
      return;
    }
    setGranting(true);
    try {
      await grantFreePeriod(grantTarget.business_id, grantTarget.owner_id, days);
      await logAction('subscription.free_period_granted', 'subscription', grantTarget.id, {
        business: grantTarget.business_name,
        days,
      });
      toast.success(`Période gratuite de ${days} jour(s) accordée.`);
      setGrantTarget(null);
      await load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setGranting(false);
    }
  };

  const confirmSuspend = async () => {
    if (!suspendTarget) return;
    setSuspending(true);
    try {
      await suspendSubscription(suspendTarget.id);
      await logAction('subscription.suspended', 'subscription', suspendTarget.id, {
        business: suspendTarget.business_name,
      });
      toast.success('Abonnement suspendu.');
      setSuspendTarget(null);
      await load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSuspending(false);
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
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Abonnements & licences</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Pilotez les formules, les abonnements professionnels et l'historique des paiements.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" onClick={() => void load()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
          <Button onClick={openCreatePlan}>
            <Plus className="mr-2 h-4 w-4" />
            Ajouter un plan
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger les abonnements.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Abonnements actifs" value={stats.active} hint="En cours de validité" icon={CheckCircle2} tone="primary" />
        <StatCard label="En essai" value={stats.trial} hint="Période gratuite" icon={CalendarClock} tone="warning" />
        <StatCard label="Expirés" value={stats.expired} hint="À relancer" icon={XCircle} tone="destructive" />
        <StatCard label="Suspendus" value={stats.suspended} hint="Accès bloqué" icon={ShieldOff} />
        <StatCard
          label="Revenus du mois"
          value={formatCurrency(stats.monthlyRevenue)}
          hint="Paiements réussis"
          icon={Wallet}
          tone="primary"
        />
      </div>

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
          <CardTitle className="min-w-0 text-base">Formules d'abonnement</CardTitle>
          <Button size="sm" variant="outline" className="shrink-0" onClick={openCreatePlan}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Ajouter un plan
          </Button>
        </CardHeader>
        <CardContent className="min-w-0 p-0 pb-2">
          {plans.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyState
                title="Aucune formule configurée"
                description="Créez une formule mensuelle ou annuelle pour permettre aux professionnels de s'abonner."
                icon={CreditCard}
                action={
                  <Button size="sm" onClick={openCreatePlan}>
                    Créer une formule
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Nom</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Type de compte</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Prix mensuel</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Prix annuel</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Essai</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Actif</th>
                    <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((plan) => (
                    <tr key={plan.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap max-w-[220px] px-4 py-3">
                        <span className="block truncate font-medium">{plan.name}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {CATEGORY_LABEL[plan.account_type]}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {plan.billing_period === 'monthly' ? formatCurrency(plan.price, plan.currency) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {plan.billing_period === 'yearly' ? formatCurrency(plan.price, plan.currency) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {plan.trial_days} jour(s)
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge className={plan.is_active ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground'}>
                          {plan.is_active ? 'Actif' : 'Inactif'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => openEditPlan(plan)}>
                          <Pencil className="mr-1.5 h-3.5 w-3.5" />
                          Modifier
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Abonnements professionnels</CardTitle>
        </CardHeader>
        <CardContent className="min-w-0 p-0 pb-2">
          {subscriptions.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyState
                title="Aucun abonnement enregistré"
                description="Les abonnements des professionnels apparaîtront ici dès leur inscription."
                icon={CalendarClock}
              />
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Professionnel</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Plan</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Statut</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Début</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Fin</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Licence Chariow</th>
                    <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map((subscription) => (
                    <tr key={subscription.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap max-w-[200px] px-4 py-3">
                        <span className="block truncate font-medium">{subscription.business_name ?? '—'}</span>
                      </td>
                      <td className="whitespace-nowrap max-w-[160px] px-4 py-3">
                        <span className="block truncate text-muted-foreground">{subscription.plan_name ?? '—'}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge className={SUBSCRIPTION_STATUS_CLASS[subscription.status] ?? 'bg-muted text-muted-foreground'}>
                          {SUBSCRIPTION_STATUS_LABEL[subscription.status]}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatDate(subscription.started_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatDate(subscription.expires_at)}
                        <span className="ml-1 text-[11px]">
                          ({daysLeft(subscription.expires_at)} j)
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className="font-mono text-xs text-muted-foreground"
                          title={licenses.get(subscription.business_id) ?? 'Aucune licence'}
                        >
                          {maskLicense(licenses.get(subscription.business_id))}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setGrantTarget(subscription);
                              setGrantDays('30');
                            }}
                          >
                            <Gift className="mr-1.5 h-3.5 w-3.5" />
                            Période gratuite
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            disabled={subscription.status === 'suspended'}
                            onClick={() => setSuspendTarget(subscription)}
                          >
                            <ShieldOff className="mr-1.5 h-3.5 w-3.5" />
                            Suspendre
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

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="flex flex-col gap-3 space-y-0 pb-3 md:flex-row md:items-center md:justify-between">
          <CardTitle className="min-w-0 text-base">Paiements</CardTitle>
          <div className="flex shrink-0 flex-col gap-2 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-md bg-primary/12 px-2 py-1 text-primary">
                <CheckCircle2 className="h-3 w-3" />
                {paymentSummary.succeededCount} réussi(s) · {formatCurrency(paymentSummary.succeededTotal)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-destructive/12 px-2 py-1 text-destructive">
                <XCircle className="h-3 w-3" />
                {paymentSummary.failedCount} échoué(s) · {formatCurrency(paymentSummary.failedTotal)}
              </span>
            </div>
            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="succeeded">Réussi</SelectItem>
                <SelectItem value="failed">Échoué</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="min-w-0 p-0 pb-2">
          {filteredPayments.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyState
                title="Aucun paiement à afficher"
                description="Aucune transaction ne correspond au filtre sélectionné."
                icon={CreditCard}
              />
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Date</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Professionnel</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Montant</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Période</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Statut</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Référence</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Licence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((payment) => (
                    <tr key={payment.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatDate(payment.paid_at ?? payment.created_at)}
                      </td>
                      <td className="whitespace-nowrap max-w-[200px] px-4 py-3">
                        <span className="block truncate">{payment.business_name ?? '—'}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        {formatCurrency(Number(payment.amount), payment.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {payment.billing_period
                          ? BILLING_PERIOD_LABEL[payment.billing_period as BillingPeriod] ?? payment.billing_period
                          : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge className={PAYMENT_STATUS_CLASS[payment.status] ?? 'bg-muted text-muted-foreground'}>
                          {PAYMENT_STATUS_LABEL[payment.status] ?? payment.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="font-mono text-xs text-muted-foreground">{payment.reference ?? '—'}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className="font-mono text-xs text-muted-foreground"
                          title={licenses.get(payment.business_id) ?? 'Aucune licence'}
                        >
                          {maskLicense(licenses.get(payment.business_id))}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={planDialogOpen} onOpenChange={setPlanDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingPlan ? 'Modifier la formule' : 'Ajouter une formule'}</DialogTitle>
            <DialogDescription className="text-pretty">
              Une formule est rattachée à un type de compte et à une période de facturation.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-name">Nom</Label>
              <Input
                id="plan-name"
                value={planForm.name}
                onChange={(event) => setPlanForm((form) => ({ ...form, name: event.target.value }))}
                placeholder="Ex. Hôtel Pro"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="plan-account-type">Type de compte</Label>
                <Select
                  value={planForm.accountType}
                  onValueChange={(value) =>
                    setPlanForm((form) => ({ ...form, accountType: value as AccountType }))
                  }
                >
                  <SelectTrigger id="plan-account-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="plan-billing-period">Période</Label>
                <Select
                  value={planForm.billingPeriod}
                  onValueChange={(value) =>
                    setPlanForm((form) => ({ ...form, billingPeriod: value as BillingPeriod }))
                  }
                >
                  <SelectTrigger id="plan-billing-period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Mensuel</SelectItem>
                    <SelectItem value="yearly">Annuel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="plan-price">
                  {planForm.billingPeriod === 'monthly' ? 'Prix mensuel' : 'Prix annuel'}
                </Label>
                <Input
                  id="plan-price"
                  type="number"
                  min="0"
                  value={planForm.price}
                  onChange={(event) => setPlanForm((form) => ({ ...form, price: event.target.value }))}
                  placeholder="15000"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="plan-currency">Devise</Label>
                <Input
                  id="plan-currency"
                  value={planForm.currency}
                  onChange={(event) => setPlanForm((form) => ({ ...form, currency: event.target.value }))}
                  placeholder="XAF"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-trial-days">Jours d'essai</Label>
              <Input
                id="plan-trial-days"
                type="number"
                min="0"
                value={planForm.trialDays}
                onChange={(event) => setPlanForm((form) => ({ ...form, trialDays: event.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-chariow-product">Identifiant produit Chariow</Label>
              <Input
                id="plan-chariow-product"
                value={planForm.chariowProductId}
                onChange={(event) => setPlanForm((form) => ({ ...form, chariowProductId: event.target.value }))}
                placeholder="prod_xxxxxxxx"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-chariow-url">URL de paiement Chariow</Label>
              <Input
                id="plan-chariow-url"
                value={planForm.chariowCheckoutUrl}
                onChange={(event) => setPlanForm((form) => ({ ...form, chariowCheckoutUrl: event.target.value }))}
                placeholder="https://checkout.chariow.com/..."
              />
              <p className="text-[11px] text-muted-foreground">
                Utilisée par la fonction serveur pour ouvrir le paiement. La clé API Chariow reste stockée côté serveur.
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Formule active</p>
                <p className="text-[11px] text-muted-foreground">
                  Une formule inactive n'est plus proposée aux professionnels.
                </p>
              </div>
              <Switch
                checked={planForm.isActive}
                onCheckedChange={(checked) => setPlanForm((form) => ({ ...form, isActive: checked }))}
                aria-label="Formule active"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPlanDialogOpen(false)}>
              Annuler
            </Button>
            <Button disabled={savingPlan} onClick={() => void savePlan()}>
              {savingPlan ? 'Enregistrement…' : editingPlan ? 'Enregistrer' : 'Créer la formule'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(grantTarget)} onOpenChange={(open) => !open && setGrantTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Accorder une période gratuite</DialogTitle>
            <DialogDescription className="text-pretty">
              Prolongez l'abonnement de {grantTarget?.business_name ?? 'ce professionnel'} sans paiement. La période
              s'ajoute à la date d'expiration actuelle si elle est encore valide.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="grant-days">Nombre de jours</Label>
            <Input
              id="grant-days"
              type="number"
              min="1"
              value={grantDays}
              onChange={(event) => setGrantDays(event.target.value)}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setGrantTarget(null)}>
              Annuler
            </Button>
            <Button disabled={granting} onClick={() => void confirmGrant()}>
              <CalendarPlus className="mr-2 h-4 w-4" />
              {granting ? 'Traitement…' : 'Accorder'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(suspendTarget)} onOpenChange={(open) => !open && setSuspendTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Suspendre cet abonnement ?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              L'abonnement de {suspendTarget?.business_name ?? 'ce professionnel'} sera marqué comme suspendu et ses
              annonces ne seront plus visibles publiquement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={suspending}
              onClick={(event) => {
                event.preventDefault();
                void confirmSuspend();
              }}
            >
              {suspending ? 'Traitement…' : 'Suspendre'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, Check, CreditCard, Loader2, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import {
  fetchMyBusiness,
  fetchPlansForAccountType,
  fetchPlatformSettings,
  fetchSubscriptionWithPlan,
} from '@/services/api';
import { BILLING_PERIOD_LABEL, SUBSCRIPTION_STATUS_LABEL } from '@/lib/constants';
import { daysLeft, formatCurrency, formatDate } from '@/lib/format';
import type { AccountType, Business, Subscription, SubscriptionPlan } from '@/types/types';

const STATUS_CLASS: Record<string, string> = {
  trial: 'bg-primary/12 text-primary',
  active: 'bg-primary/12 text-primary',
  expired: 'bg-destructive/12 text-destructive',
  suspended: 'bg-destructive/12 text-destructive',
  cancelled: 'bg-muted text-muted-foreground',
};

export default function ProSubscriptionPage() {
  const { user, profile } = useAuth();
  const [business, setBusiness] = useState<Business | null>(null);
  const [subscription, setSubscription] = useState<(Subscription & { plan_name: string | null }) | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [supportEmail, setSupportEmail] = useState('support@mozice.com');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [licenseKey, setLicenseKey] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [biz, settings] = await Promise.all([fetchMyBusiness(user.id), fetchPlatformSettings()]);
      setBusiness(biz);
      const email = settings.support_email;
      if (typeof email === 'string' && email.trim()) setSupportEmail(email.trim());

      const accountType: AccountType = biz?.account_type ?? profile?.account_type ?? 'hotel';
      const [planRows, sub] = await Promise.all([
        fetchPlansForAccountType(accountType),
        biz ? fetchSubscriptionWithPlan(biz.id) : Promise.resolve(null),
      ]);
      setPlans(Array.isArray(planRows) ? planRows : []);
      setSubscription(sub);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user, profile?.account_type]);

  useEffect(() => {
    void load();
  }, [load]);

  const remaining = subscription ? daysLeft(subscription.expires_at) : 0;

  const groupedPlans = useMemo(() => {
    const monthly = plans.filter((plan) => plan.billing_period === 'monthly');
    const yearly = plans.filter((plan) => plan.billing_period === 'yearly');
    return { monthly, yearly };
  }, [plans]);

  const handleSubscribe = async (plan: SubscriptionPlan) => {
    if (!business) {
      toast.error('Complétez votre profil professionnel avant de souscrire.');
      return;
    }
    setBusyPlan(plan.id);
    setCheckoutError(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('chariow-checkout', {
        body: { planId: plan.id, businessId: business.id },
      });
      if (invokeError) throw invokeError;
      const checkoutUrl = (data as { checkoutUrl?: string } | null)?.checkoutUrl;
      if (!checkoutUrl) {
        throw new Error("Le service de paiement n'a pas renvoyé de lien de paiement.");
      }
      window.open(checkoutUrl, '_blank', 'noopener');
      toast.success(
        'Page de paiement ouverte dans un nouvel onglet. Votre abonnement sera activé après validation côté serveur.',
      );
    } catch (err) {
      const message = (err as Error).message;
      setCheckoutError(message);
      toast.error('Le paiement en ligne est momentanément indisponible.');
    } finally {
      setBusyPlan(null);
    }
  };

  const handleVerify = async () => {
    if (!business) return;
    if (!licenseKey.trim()) {
      toast.error('Saisissez la clé de licence reçue après votre paiement Chariow.');
      return;
    }
    setVerifying(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('chariow-verify', {
        body: { businessId: business.id, licenseKey: licenseKey.trim() },
      });
      if (invokeError) throw invokeError;
      const refreshed = await fetchSubscriptionWithPlan(business.id);
      setSubscription(refreshed);
      if (refreshed && refreshed.status === 'active') {
        toast.success('Paiement confirmé : votre abonnement est actif.');
      } else {
        const status = (data as { status?: string } | null)?.status;
        toast.info(
          status
            ? `Aucun paiement validé pour le moment (statut : ${status}).`
            : 'Aucun paiement validé pour le moment.',
        );
      }
    } catch (err) {
      toast.error(`Vérification impossible : ${(err as Error).message}`);
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-48 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Abonnement</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Gérez votre formule et assurez la visibilité continue de vos annonces.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button asChild variant="outline">
            <Link to="/pro/payments">Historique des paiements</Link>
          </Button>
        </div>
      </div>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Activer une licence Chariow</CardTitle>
          <CardDescription className="text-pretty">
            Après votre paiement, saisissez la clé de licence reçue. La validation est effectuée côté serveur :
            vos annonces redeviennent visibles dès que Chariow confirme la licence.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="license-key">Clé de licence</Label>
            <Input
              id="license-key"
              value={licenseKey}
              onChange={(event) => setLicenseKey(event.target.value)}
              placeholder="MZ-XXXXXXXX-XXXX"
              className="min-h-11"
            />
          </div>
          <Button className="shrink-0" disabled={verifying || !business} onClick={() => void handleVerify()}>
            {verifying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Vérifier la licence
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger votre abonnement.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      <Card className="border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-4 w-4 text-primary" />
            Statut de mon abonnement
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {subscription ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <p className="min-w-0 text-lg font-semibold">{subscription.plan_name ?? 'Formule Mozice Pro'}</p>
                <Badge className={STATUS_CLASS[subscription.status] ?? 'bg-muted text-muted-foreground'}>
                  {SUBSCRIPTION_STATUS_LABEL[subscription.status]}
                </Badge>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <div className="min-w-0 rounded-md border border-border p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Début</p>
                  <p className="mt-1 text-sm font-medium">{formatDate(subscription.started_at)}</p>
                </div>
                <div className="min-w-0 rounded-md border border-border p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Fin</p>
                  <p className="mt-1 text-sm font-medium">{formatDate(subscription.expires_at)}</p>
                </div>
                <div className="min-w-0 rounded-md border border-border p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Jours restants</p>
                  <p className="mt-1 text-sm font-medium">{remaining} jour{remaining > 1 ? 's' : ''}</p>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-3 rounded-md border border-warning/40 bg-warning/15 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <div className="min-w-0">
                <p className="text-sm font-medium">Aucun abonnement enregistré</p>
                <p className="mt-1 text-xs text-pretty text-muted-foreground">
                  Choisissez une formule ci-dessous pour rendre vos annonces visibles publiquement.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3 rounded-md bg-muted/60 p-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p className="min-w-0 text-xs text-pretty text-muted-foreground">
              Vos annonces sont visibles publiquement tant que votre abonnement est actif. À l'expiration, elles sont
              masquées automatiquement — aucune donnée n'est supprimée.
            </p>
          </div>
        </CardContent>
      </Card>

      {checkoutError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Paiement en ligne indisponible</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">
            {checkoutError} Vous pouvez contacter notre support pour finaliser votre abonnement manuellement.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <a href={`mailto:${supportEmail}?subject=${encodeURIComponent('Abonnement Mozice Pro')}`}>
              <Mail className="mr-2 h-3.5 w-3.5" />
              Contacter le support
            </a>
          </Button>
        </div>
      )}

      {plans.length === 0 ? (
        <EmptyState
          title="Aucune formule disponible"
          description="Les formules de votre catégorie ne sont pas encore publiées. Contactez le support pour être accompagné."
          icon={CreditCard}
          action={
            <Button asChild variant="outline">
              <a href={`mailto:${supportEmail}?subject=${encodeURIComponent('Formules d’abonnement')}`}>
                Contacter le support
              </a>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {(['monthly', 'yearly'] as const).map((period) =>
            groupedPlans[period].length === 0 ? null : (
              <div key={period} className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  {BILLING_PERIOD_LABEL[period]}
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {groupedPlans[period].map((plan) => {
                    const isCurrent = subscription?.plan_id === plan.id && subscription?.status === 'active';
                    return (
                      <Card key={plan.id} className="flex min-w-0 flex-col border-border shadow-card">
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <CardTitle className="min-w-0 text-base text-balance">{plan.name}</CardTitle>
                            {isCurrent && <Badge className="shrink-0 bg-primary/12 text-primary">Formule actuelle</Badge>}
                          </div>
                          <p className="mt-2 text-2xl font-bold">
                            {formatCurrency(plan.price, plan.currency)}
                            <span className="ml-1 text-xs font-normal text-muted-foreground">
                              / {period === 'monthly' ? 'mois' : 'an'}
                            </span>
                          </p>
                          {plan.trial_days > 0 && (
                            <p className="text-[11px] text-muted-foreground">
                              {plan.trial_days} jour(s) d'essai inclus
                            </p>
                          )}
                        </CardHeader>
                        <CardContent className="flex flex-1 flex-col justify-between gap-4">
                          <ul className="space-y-2">
                            {(Array.isArray(plan.features) ? plan.features : []).map((feature) => (
                              <li key={feature} className="flex items-start gap-2 text-sm">
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                <span className="min-w-0 text-pretty text-muted-foreground">{feature}</span>
                              </li>
                            ))}
                          </ul>
                          <Button
                            className="w-full"
                            disabled={busyPlan === plan.id || !business}
                            onClick={() => void handleSubscribe(plan)}
                          >
                            {busyPlan === plan.id ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <CreditCard className="mr-2 h-4 w-4" />
                            )}
                            {busyPlan === plan.id ? 'Redirection…' : 'Souscrire'}
                          </Button>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ),
          )}
        </div>
      )}

      <div className="rounded-lg border border-border bg-card p-4">
        <p className="text-xs text-pretty text-muted-foreground">
          Le paiement est traité par notre partenaire Chariow. L'activation de votre abonnement intervient uniquement
          après validation du paiement côté serveur : aucun abonnement n'est activé depuis cette page.
        </p>
        <Button asChild variant="link" size="sm" className="mt-1 px-0">
          <a href={`mailto:${supportEmail}?subject=${encodeURIComponent('Question sur mon abonnement')}`}>
            Contacter le support : {supportEmail}
          </a>
        </Button>
      </div>
    </div>
  );
}

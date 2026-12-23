import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, Receipt, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/contexts/AuthContext';
import { fetchLicenses, fetchMyBusiness, fetchPaymentsWithPlan } from '@/services/api';
import { BILLING_PERIOD_LABEL } from '@/lib/constants';
import { formatCurrency, formatDate } from '@/lib/format';
import type { Payment, UserLicense } from '@/types/types';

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

type PaymentRow = Payment & { plan_name: string | null; billing_period: string | null };

export default function ProPaymentsPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [licenses, setLicenses] = useState<UserLicense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [paymentRows, biz] = await Promise.all([fetchPaymentsWithPlan(user.id), fetchMyBusiness(user.id)]);
      setPayments(Array.isArray(paymentRows) ? paymentRows : []);
      if (biz) {
        const licenseRows = await fetchLicenses(biz.id);
        setLicenses(Array.isArray(licenseRows) ? licenseRows : []);
      } else {
        setLicenses([]);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const licenseByPlan = useMemo(() => {
    const map = new Map<string, string>();
    [...licenses]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .forEach((license) => {
        if (license.plan_id && !map.has(license.plan_id)) map.set(license.plan_id, license.license_key);
      });
    return map;
  }, [licenses]);

  const summary = useMemo(() => {
    const succeeded = payments.filter((payment) => payment.status === 'succeeded');
    const failed = payments.filter((payment) => payment.status === 'failed');
    const currency = succeeded[0]?.currency ?? payments[0]?.currency ?? 'XAF';
    return {
      total: succeeded.reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0),
      currency,
      succeeded: succeeded.length,
      failed: failed.length,
    };
  }, [payments]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Historique des paiements</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Retrouvez toutes vos transactions d'abonnement et leurs références.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button asChild variant="outline">
            <Link to="/pro/subscription">Gérer mon abonnement</Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger vos paiements.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatCard
          label="Total payé"
          value={formatCurrency(summary.total, summary.currency)}
          hint="Paiements réussis"
          icon={CreditCard}
          tone="primary"
        />
        <StatCard label="Paiements réussis" value={summary.succeeded} hint="Transactions confirmées" icon={CheckCircle2} />
        <StatCard
          label="Paiements échoués"
          value={summary.failed}
          hint="Transactions refusées"
          icon={XCircle}
          tone={summary.failed > 0 ? 'destructive' : 'default'}
        />
      </div>

      {payments.length === 0 ? (
        <EmptyState
          title="Aucun paiement enregistré"
          description="Vos paiements apparaîtront ici après votre premier abonnement souscrit via Chariow."
          icon={Receipt}
          action={
            <Button asChild>
              <Link to="/pro/subscription">Choisir un abonnement</Link>
            </Button>
          }
        />
      ) : (
        <Card className="min-w-0 border-border shadow-card">
          <CardContent className="p-0">
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Date</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Référence</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Plan</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Montant</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Période</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Statut</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Licence Chariow</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-3">{formatDate(payment.paid_at ?? payment.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                        {payment.reference ?? '—'}
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <span className="block truncate">{payment.plan_name ?? '—'}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        {formatCurrency(Number(payment.amount ?? 0), payment.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {payment.billing_period
                          ? (BILLING_PERIOD_LABEL[payment.billing_period as keyof typeof BILLING_PERIOD_LABEL] ??
                            payment.billing_period)
                          : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge className={PAYMENT_STATUS_CLASS[payment.status] ?? 'bg-muted text-muted-foreground'}>
                          {PAYMENT_STATUS_LABEL[payment.status] ?? payment.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                        {(payment.plan_id ? licenseByPlan.get(payment.plan_id) : null) ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="rounded-lg border border-border bg-muted/50 p-4">
        <p className="min-w-0 text-xs text-pretty text-muted-foreground">
          Les paiements sont traités par Chariow. Un paiement marqué « en attente » est en cours de vérification par
          notre serveur : utilisez le bouton « Vérifier mon paiement » de la page Abonnement pour actualiser son statut.
        </p>
      </div>
    </div>
  );
}

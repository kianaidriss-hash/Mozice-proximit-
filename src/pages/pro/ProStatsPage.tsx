import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Eye, MessageSquare, MousePointerClick, Phone, ShieldCheck, Star, UserRound } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/contexts/AuthContext';
import { fetchBusinessStatsRange, fetchMyBusiness, type ProStatsRange } from '@/services/api';
import { cn } from '@/lib/utils';

const RANGES: { value: 7 | 30 | 90; label: string }[] = [
  { value: 7, label: '7 jours' },
  { value: 30, label: '30 jours' },
  { value: 90, label: '90 jours' },
];

function shortDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' }).format(date);
}

export default function ProStatsPage() {
  const { user } = useAuth();
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const [stats, setStats] = useState<ProStatsRange | null>(null);
  const [hasBusiness, setHasBusiness] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (days: number) => {
      if (!user) return;
      setLoading(true);
      setError(null);
      try {
        const biz = await fetchMyBusiness(user.id);
        if (!biz) {
          setHasBusiness(false);
          setStats(null);
          return;
        }
        setHasBusiness(true);
        const data = await fetchBusinessStatsRange(biz.id, days);
        setStats(data);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    void load(range);
  }, [load, range]);

  const chartData = useMemo(
    () =>
      (stats?.daily ?? []).map((row) => ({
        date: shortDate(row.date),
        vues: row.views,
        clics: row.clicks,
      })),
    [stats],
  );

  const listingData = useMemo(
    () =>
      (stats?.perListing ?? []).map((row) => ({
        name: row.title.length > 18 ? `${row.title.slice(0, 18)}…` : row.title,
        vues: row.views,
      })),
    [stats],
  );

  const usingTotals = stats
    ? stats.listingViews + stats.profileViews + stats.phoneClicks + stats.whatsappClicks === 0
    : false;

  const hasChartData = chartData.some((row) => row.vues > 0 || row.clics > 0);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Statistiques</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Mesurez l'intérêt porté à votre profil et à vos annonces sur la période sélectionnée.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <div className="flex rounded-md border border-border bg-card p-1">
            {RANGES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setRange(option.value)}
                aria-pressed={range === option.value}
                className={cn(
                  'rounded px-3 py-1 text-xs font-medium transition-colors',
                  range === option.value
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger les statistiques.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load(range)}>
            Réessayer
          </Button>
        </div>
      )}

      {!hasBusiness ? (
        <EmptyState
          title="Aucune donnée à afficher"
          description="Complétez votre profil professionnel et publiez une annonce pour commencer à collecter des statistiques."
          icon={BarChart3}
          action={
            <Button asChild>
              <Link to="/pro/profile">Compléter mon profil</Link>
            </Button>
          }
        />
      ) : (
        <>
          {usingTotals && (
            <div className="rounded-lg border border-border bg-muted/50 p-3">
              <p className="text-xs text-pretty text-muted-foreground">
                Aucun événement enregistré sur cette période. Les compteurs de vues et de clics affichent le cumul
                depuis la création de vos annonces.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatCard
              label="Vues du profil"
              value={stats?.profileViews ?? 0}
              hint={`${range} derniers jours`}
              icon={UserRound}
            />
            <StatCard
              label="Vues des annonces"
              value={usingTotals ? (stats?.totals.listingViews ?? 0) : (stats?.listingViews ?? 0)}
              hint={usingTotals ? 'Cumul depuis la création' : `${range} derniers jours`}
              icon={Eye}
              tone="primary"
            />
            <StatCard
              label="Clics téléphone"
              value={usingTotals ? (stats?.totals.phoneClicks ?? 0) : (stats?.phoneClicks ?? 0)}
              hint={usingTotals ? 'Cumul depuis la création' : `${range} derniers jours`}
              icon={Phone}
            />
            <StatCard
              label="Clics WhatsApp"
              value={usingTotals ? (stats?.totals.whatsappClicks ?? 0) : (stats?.whatsappClicks ?? 0)}
              hint={usingTotals ? 'Cumul depuis la création' : `${range} derniers jours`}
              icon={MousePointerClick}
              tone="warning"
            />
            <StatCard label="Messages reçus" value={stats?.messages ?? 0} hint="Conversations ouvertes" icon={MessageSquare} />
            <StatCard
              label="Nombre d'avis"
              value={stats?.reviews ?? 0}
              hint={stats && stats.ratingAvg > 0 ? `Note moyenne ${stats.ratingAvg.toFixed(1)}/5` : 'Aucun avis'}
              icon={Star}
            />
          </div>

          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Vues quotidiennes</CardTitle>
              <p className="text-xs text-muted-foreground">Vues et clics enregistrés jour par jour.</p>
            </CardHeader>
            <CardContent>
              {!hasChartData ? (
                <EmptyState
                  title="Aucune donnée sur la période"
                  description="Les vues apparaîtront ici dès que des visiteurs consulteront vos annonces."
                  icon={BarChart3}
                />
              ) : (
                <div className="w-full min-w-0 overflow-hidden">
                  <ResponsiveContainer width="100%" height={280}>
                    <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="proViewsGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Legend layout="horizontal" wrapperStyle={{ paddingTop: 8 }} />
                      <Area
                        type="monotone"
                        dataKey="vues"
                        name="Vues"
                        stroke="hsl(var(--primary))"
                        fill="url(#proViewsGradient)"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="clics"
                        name="Clics"
                        stroke="hsl(var(--chart-2))"
                        fill="hsl(var(--chart-2))"
                        fillOpacity={0.08}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Vues par annonce</CardTitle>
              <p className="text-xs text-muted-foreground">Les six annonces les plus consultées.</p>
            </CardHeader>
            <CardContent>
              {listingData.length === 0 ? (
                <EmptyState
                  title="Aucune annonce à comparer"
                  description="Publiez plusieurs annonces pour comparer leur performance."
                  icon={BarChart3}
                  action={
                    <Button asChild size="sm">
                      <Link to="/pro/listings/new">Créer une annonce</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="w-full min-w-0 overflow-hidden">
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={listingData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" interval={0} />
                      <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Legend layout="horizontal" wrapperStyle={{ paddingTop: 8 }} />
                      <Bar dataKey="vues" name="Vues" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/50 p-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-card text-primary">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <p className="min-w-0 text-xs text-pretty text-muted-foreground">
              Les statistiques sont agrégées et anonymisées afin de respecter la vie privée des visiteurs.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

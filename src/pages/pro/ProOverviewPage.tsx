import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Eye,
  MessageSquare,
  MousePointerClick,
  Plus,
  Star,
  Store,
  Tag,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchBusinessStats,
  fetchConversations,
  fetchMessagesForConversations,
  fetchMyBusiness,
  fetchMyListings,
  fetchNotifications,
  fetchRecentListingEvents,
  fetchSubscriptionWithPlan,
  type ListingEventRow,
} from '@/services/api';
import { LISTING_STATUS_CLASS, LISTING_STATUS_LABEL, SUBSCRIPTION_STATUS_LABEL } from '@/lib/constants';
import { daysLeft, formatCurrency, formatDate, formatRelative, primaryPrice } from '@/lib/format';
import type {
  Business,
  BusinessStats,
  Conversation,
  Listing,
  Message,
  Notification,
  Subscription,
} from '@/types/types';

const EVENT_LABEL: Record<string, string> = {
  profile_view: 'Vue de votre profil',
  listing_view: "Vue d'une annonce",
  phone_click: 'Clic sur le téléphone',
  whatsapp_click: 'Clic sur WhatsApp',
};

function SubscriptionBanner({
  subscription,
}: {
  subscription: (Subscription & { plan_name: string | null }) | null;
}) {
  if (!subscription) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-warning/15 p-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-balance">Aucun abonnement actif</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">
            Choisissez une formule pour rendre vos annonces visibles publiquement.
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link to="/pro/subscription">Choisir un abonnement</Link>
        </Button>
      </div>
    );
  }

  const remaining = daysLeft(subscription.expires_at);

  if (subscription.status === 'trial') {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/10 p-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-balance">
            Essai gratuit — {remaining} jour{remaining > 1 ? 's' : ''} restant{remaining > 1 ? 's' : ''}
          </p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">
            Votre essai se termine le {formatDate(subscription.expires_at)}. Souscrivez pour conserver la visibilité de
            vos annonces.
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link to="/pro/subscription">Choisir un abonnement</Link>
        </Button>
      </div>
    );
  }

  if (subscription.status === 'active') {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/12 text-primary">
            <CalendarClock className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-balance">
              Abonnement {subscription.plan_name ?? 'Mozice Pro'} — actif
            </p>
            <p className="mt-1 text-xs text-pretty text-muted-foreground">
              Valable jusqu'au {formatDate(subscription.expires_at)} · {remaining} jour{remaining > 1 ? 's' : ''}{' '}
              restant{remaining > 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link to="/pro/subscription">Gérer mon abonnement</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-balance">
          Abonnement {SUBSCRIPTION_STATUS_LABEL[subscription.status].toLowerCase()}
        </p>
        <p className="mt-1 text-xs text-pretty text-muted-foreground">
          Vos annonces sont masquées du public depuis le {formatDate(subscription.expires_at)}. Aucune donnée n'a été
          supprimée : renouvelez pour les réafficher immédiatement.
        </p>
      </div>
      <Button asChild className="shrink-0">
        <Link to="/pro/subscription">Renouveler mon abonnement</Link>
      </Button>
    </div>
  );
}

export default function ProOverviewPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [subscription, setSubscription] = useState<(Subscription & { plan_name: string | null }) | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [lastMessages, setLastMessages] = useState<Message[]>([]);
  const [stats, setStats] = useState<BusinessStats | null>(null);
  const [events, setEvents] = useState<(ListingEventRow & { listing_title: string | null })[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const biz = await fetchMyBusiness(user.id);
      setBusiness(biz);

      const [listingRows, notificationRows, conversationRows] = await Promise.all([
        fetchMyListings(user.id),
        fetchNotifications(user.id),
        fetchConversations(user.id),
      ]);

      setListings(Array.isArray(listingRows) ? listingRows : []);
      setNotifications(Array.isArray(notificationRows) ? notificationRows : []);

      const owned = (Array.isArray(conversationRows) ? conversationRows : []).filter((row) => row.owner_id === user.id);
      setConversations(owned);

      if (owned.length) {
        const messages = await fetchMessagesForConversations(
          owned.map((row) => row.id),
          200,
        );
        setLastMessages(Array.isArray(messages) ? messages : []);
      } else {
        setLastMessages([]);
      }

      if (biz) {
        const [sub, statsData, eventRows] = await Promise.all([
          fetchSubscriptionWithPlan(biz.id),
          fetchBusinessStats(biz.id),
          fetchRecentListingEvents(biz.id, 6),
        ]);
        setSubscription(sub);
        setStats(statsData);
        setEvents(Array.isArray(eventRows) ? eventRows : []);
      } else {
        setSubscription(null);
        setStats(null);
        setEvents([]);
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

  const unreadCount = useMemo(() => notifications.filter((row) => !row.is_read).length, [notifications]);

  const lastMessageByConversation = useMemo(() => {
    const map = new Map<string, Message>();
    lastMessages.forEach((message) => {
      if (!map.has(message.conversation_id)) map.set(message.conversation_id, message);
    });
    return map;
  }, [lastMessages]);

  const recentListings = useMemo(() => listings.slice(0, 5), [listings]);
  const recentConversations = useMemo(() => conversations.slice(0, 4), [conversations]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-20 w-full" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-72 w-full md:col-span-2" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Vue d'ensemble</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Suivez la performance de votre activité Mozice en un coup d'œil.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button asChild variant="outline">
            <Link to="/pro/subscription">Mon abonnement</Link>
          </Button>
          <Button asChild>
            <Link to="/pro/listings/new">
              <Plus className="mr-2 h-4 w-4" />
              Nouvelle annonce
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger votre tableau de bord.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      {!business ? (
        <Card className="border-border shadow-card">
          <CardContent className="flex flex-col items-start gap-4 p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/12 text-primary">
              <Store className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-balance">Complétez votre profil professionnel</h2>
              <p className="mt-1 max-w-xl text-sm text-pretty text-muted-foreground">
                Votre fiche professionnelle n'existe pas encore. Renseignez le nom de votre établissement, votre
                adresse et vos coordonnées pour commencer à publier des annonces sur Mozice.
              </p>
            </div>
            <Button asChild>
              <Link to="/pro/profile">
                Créer ma fiche professionnelle
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <SubscriptionBanner subscription={subscription} />

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard
              label="Vues des annonces"
              value={stats?.listingViews ?? 0}
              hint="30 derniers jours"
              icon={Eye}
              tone="primary"
            />
            <StatCard
              label="Messages reçus"
              value={stats?.messages ?? 0}
              hint="Conversations ouvertes"
              icon={MessageSquare}
            />
            <StatCard
              label="Clics WhatsApp"
              value={stats?.whatsappClicks ?? 0}
              hint="30 derniers jours"
              icon={MousePointerClick}
              tone="warning"
            />
            <StatCard
              label="Note moyenne"
              value={stats && stats.ratingAvg > 0 ? `${stats.ratingAvg.toFixed(1)}/5` : '—'}
              hint={`${stats?.reviews ?? 0} avis`}
              icon={Star}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card className="min-w-0 border-border shadow-card md:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
                <CardTitle className="min-w-0 text-base">Mes annonces récentes</CardTitle>
                <Button asChild variant="ghost" size="sm" className="shrink-0">
                  <Link to="/pro/listings">
                    Tout voir
                    <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="p-0 pb-2">
                {recentListings.length === 0 ? (
                  <div className="px-4 pb-4">
                    <EmptyState
                      title="Aucune annonce pour le moment"
                      description="Publiez votre première annonce pour apparaître dans les résultats de recherche."
                      icon={Tag}
                      action={
                        <Button asChild size="sm">
                          <Link to="/pro/listings/new">Créer une annonce</Link>
                        </Button>
                      }
                    />
                  </div>
                ) : (
                  <div className="min-w-0 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Annonce</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Statut</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Prix</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Vues</th>
                          <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentListings.map((listing) => {
                          const price = primaryPrice(listing);
                          return (
                            <tr key={listing.id} className="border-b border-border last:border-0">
                              <td className="max-w-[220px] px-4 py-3">
                                <Link
                                  to={`/pro/listings/${listing.id}/edit`}
                                  className="block truncate font-medium hover:text-primary"
                                >
                                  {listing.title}
                                </Link>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <Badge className={LISTING_STATUS_CLASS[listing.status]}>
                                  {LISTING_STATUS_LABEL[listing.status]}
                                </Badge>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                                {price.amount === null ? '—' : `${formatCurrency(price.amount, listing.currency)} ${price.unit}`}
                              </td>
                              <td className="tabular whitespace-nowrap px-4 py-3">{listing.views_count}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                <Button asChild variant="ghost" size="sm">
                                  <Link to={`/pro/listings/${listing.id}/edit`}>Modifier</Link>
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="min-w-0 space-y-4">
              <Card className="min-w-0 border-border shadow-card">
                <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
                  <CardTitle className="min-w-0 text-base">Messages récents</CardTitle>
                  <Button asChild variant="ghost" size="sm" className="shrink-0">
                    <Link to="/pro/messages">Ouvrir</Link>
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {recentConversations.length === 0 ? (
                    <p className="text-xs text-pretty text-muted-foreground">
                      Aucun message pour l'instant. Les demandes de vos clients apparaîtront ici.
                    </p>
                  ) : (
                    recentConversations.map((conversation) => {
                      const last = lastMessageByConversation.get(conversation.id);
                      const excerpt = last?.body?.trim()
                        ? last.body
                        : last?.image_url
                          ? 'Photo envoyée'
                          : 'Nouvelle conversation';
                      return (
                        <Link
                          key={conversation.id}
                          to="/pro/messages"
                          className="flex items-start gap-3 rounded-md p-2 transition-colors hover:bg-accent"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase">
                            {conversation.client_name.slice(0, 2)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="truncate text-sm font-medium">{conversation.client_name}</p>
                              <span className="shrink-0 text-[11px] text-muted-foreground">
                                {formatRelative(last?.created_at ?? conversation.last_message_at)}
                              </span>
                            </div>
                            <p className="truncate text-xs text-muted-foreground">{excerpt}</p>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card className="min-w-0 border-border shadow-card">
                <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
                  <CardTitle className="min-w-0 text-base">Activité récente</CardTitle>
                  <Button asChild variant="ghost" size="sm" className="shrink-0">
                    <Link to="/pro/stats">Stats</Link>
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {events.length === 0 ? (
                    <p className="text-xs text-pretty text-muted-foreground">
                      Aucune activité enregistrée pour le moment.
                    </p>
                  ) : (
                    events.map((event) => (
                      <div key={event.id} className="flex items-start gap-2.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">{EVENT_LABEL[event.event_type] ?? 'Activité'}</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {event.listing_title ?? 'Profil professionnel'} · {formatRelative(event.created_at)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="min-w-0 border-border shadow-card">
                <CardContent className="flex items-center gap-3 p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <BellRing className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {unreadCount > 0 ? `${unreadCount} notification(s) non lue(s)` : 'Aucune notification non lue'}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">Restez informé de la vie de votre compte.</p>
                  </div>
                  <Button asChild variant="ghost" size="sm" className="shrink-0">
                    <Link to="/pro/notifications">Voir</Link>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

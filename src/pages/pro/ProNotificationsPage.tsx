import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CreditCard,
  Loader2,
  MessageSquare,
  Star,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '@/services/api';
import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Notification } from '@/types/types';

const TYPE_ICON: Record<string, LucideIcon> = {
  message: MessageSquare,
  review: Star,
  subscription: CalendarClock,
  payment: CreditCard,
  listing: Tag,
  system: Bell,
};

type Filter = 'all' | 'unread';

export default function ProNotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [markingAll, setMarkingAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchNotifications(user.id);
      setNotifications(Array.isArray(rows) ? rows : []);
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

  const filtered = useMemo(
    () => (filter === 'unread' ? notifications.filter((row) => !row.is_read) : notifications),
    [notifications, filter],
  );

  const handleOpen = async (notification: Notification) => {
    setBusyId(notification.id);
    try {
      if (!notification.is_read) {
        await markNotificationRead(notification.id);
        setNotifications((current) =>
          current.map((row) => (row.id === notification.id ? { ...row, is_read: true } : row)),
        );
      }
      if (notification.link && notification.link.startsWith('/')) navigate(notification.link);
    } catch (err) {
      toast.error(`Action impossible : ${(err as Error).message}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAll = async () => {
    if (!user) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(user.id);
      setNotifications((current) => current.map((row) => ({ ...row, is_read: true })));
      toast.success('Toutes les notifications sont marquées comme lues.');
    } catch (err) {
      toast.error(`Action impossible : ${(err as Error).message}`);
    } finally {
      setMarkingAll(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Notifications</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Suivez les messages, avis et alertes liés à votre activité. {unreadCount} non lue(s).
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button variant="outline" disabled={markingAll || unreadCount === 0} onClick={() => void handleMarkAll()}>
            {markingAll ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCheck className="mr-2 h-4 w-4" />}
            Tout marquer comme lu
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger vos notifications.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
        <TabsList className="w-full justify-start md:w-auto">
          <TabsTrigger value="all">Toutes</TabsTrigger>
          <TabsTrigger value="unread">Non lues ({unreadCount})</TabsTrigger>
        </TabsList>
      </Tabs>

      {notifications.length === 0 ? (
        <EmptyState
          title="Aucune notification"
          description="Vous serez averti ici dès qu'un client vous contacte ou qu'un avis est publié."
          icon={Bell}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Aucune notification non lue"
          description="Vous avez lu toutes vos notifications. Revenez plus tard pour suivre votre activité."
          icon={CheckCheck}
          action={
            <Button variant="outline" onClick={() => setFilter('all')}>
              Voir toutes les notifications
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((notification) => {
            const Icon = TYPE_ICON[notification.type] ?? Bell;
            return (
              <Card
                key={notification.id}
                className={cn(
                  'min-w-0 border-border shadow-card transition-colors',
                  !notification.is_read && 'border-l-2 border-l-primary bg-primary/5',
                )}
              >
                <CardContent className="p-0">
                  <button
                    type="button"
                    onClick={() => void handleOpen(notification)}
                    disabled={busyId === notification.id}
                    className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-accent/50 disabled:opacity-70"
                  >
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-md',
                        notification.is_read ? 'bg-muted text-muted-foreground' : 'bg-primary/12 text-primary',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className={cn('truncate text-sm', notification.is_read ? 'font-medium' : 'font-semibold')}>
                          {notification.title}
                        </p>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {formatRelative(notification.created_at)}
                        </span>
                      </div>
                      {notification.body && (
                        <p className="mt-0.5 text-xs text-pretty text-muted-foreground">{notification.body}</p>
                      )}
                    </div>
                    {!notification.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                  </button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

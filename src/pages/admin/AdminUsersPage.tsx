import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Tag,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import {
  fetchPaymentsWithPlan,
  fetchSubscriptionWithPlan,
  logAdminAction,
  setUserSuspended,
  updateProfile,
} from '@/services/api';
import {
  ACCOUNT_TYPES,
  CATEGORY_LABEL,
  LISTING_STATUS_CLASS,
  LISTING_STATUS_LABEL,
  PAGE_SIZE,
  SUBSCRIPTION_STATUS_LABEL,
} from '@/lib/constants';
import { formatCurrency, formatDate, initials } from '@/lib/format';
import type {
  AccountType,
  Business,
  ListingStatus,
  Payment,
  Profile,
  Subscription,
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

interface DetailListing {
  id: string;
  title: string;
  status: ListingStatus;
  category: AccountType;
  city: string | null;
  created_at: string;
}

interface DetailData {
  listings: DetailListing[];
  subscription: (Subscription & { plan_name: string | null }) | null;
  payments: (Payment & { plan_name: string | null; billing_period: string | null })[];
}

interface EditForm {
  firstName: string;
  lastName: string;
  phone: string;
  city: string;
  accountType: AccountType;
}

export default function AdminUsersPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);

  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [detailProfile, setDetailProfile] = useState<Profile | null>(null);
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [editTarget, setEditTarget] = useState<Profile | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({
    firstName: '',
    lastName: '',
    phone: '',
    city: '',
    accountType: 'hotel',
  });
  const [saving, setSaving] = useState(false);

  const [suspendTarget, setSuspendTarget] = useState<Profile | null>(null);
  const [suspending, setSuspending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, businessRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('businesses').select('*').limit(500),
      ]);
      const firstError = profileRes.error ?? businessRes.error;
      if (firstError) throw firstError;
      setProfiles(Array.isArray(profileRes.data) ? profileRes.data : []);
      setBusinesses(Array.isArray(businessRes.data) ? businessRes.data : []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const businessByOwner = useMemo(() => {
    const map = new Map<string, Business>();
    businesses.forEach((business) => {
      if (!map.has(business.owner_id)) map.set(business.owner_id, business);
    });
    return map;
  }, [businesses]);

  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((profile) => {
      if (profile.city) set.add(profile.city);
    });
    businesses.forEach((business) => {
      if (business.city) set.add(business.city);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [profiles, businesses]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return profiles.filter((profile) => {
      const business = businessByOwner.get(profile.id);
      const fullName = `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim().toLowerCase();
      const matchesSearch =
        !term ||
        fullName.includes(term) ||
        (profile.username ?? '').toLowerCase().includes(term) ||
        (profile.email ?? '').toLowerCase().includes(term);
      const city = profile.city ?? business?.city ?? '';
      const category = profile.account_type ?? business?.account_type ?? '';
      const matchesCity = cityFilter === 'all' || city === cityFilter;
      const matchesCategory = categoryFilter === 'all' || category === categoryFilter;
      const matchesRole = roleFilter === 'all' || profile.role === roleFilter;
      const matchesStatus =
        statusFilter === 'all' || (statusFilter === 'suspended' ? profile.is_suspended : !profile.is_suspended);
      return matchesSearch && matchesCity && matchesCategory && matchesRole && matchesStatus;
    });
  }, [profiles, businessByOwner, search, cityFilter, categoryFilter, roleFilter, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, cityFilter, categoryFilter, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const openDetail = async (profile: Profile) => {
    setDetailProfile(profile);
    setDetail(null);
    setDetailLoading(true);
    try {
      const business = businessByOwner.get(profile.id) ?? null;
      const [listingRes, subscription, paymentRows] = await Promise.all([
        supabase
          .from('listings')
          .select('id, title, status, category, city, created_at')
          .eq('owner_id', profile.id)
          .order('created_at', { ascending: false })
          .limit(50),
        business ? fetchSubscriptionWithPlan(business.id) : Promise.resolve(null),
        fetchPaymentsWithPlan(profile.id),
      ]);
      if (listingRes.error) throw listingRes.error;
      setDetail({
        listings: Array.isArray(listingRes.data) ? (listingRes.data as DetailListing[]) : [],
        subscription,
        payments: Array.isArray(paymentRows) ? paymentRows : [],
      });
    } catch (err) {
      toast.error(`Détail indisponible : ${(err as Error).message}`);
    } finally {
      setDetailLoading(false);
    }
  };

  const openEdit = (profile: Profile) => {
    const business = businessByOwner.get(profile.id);
    setEditTarget(profile);
    setEditForm({
      firstName: profile.first_name ?? '',
      lastName: profile.last_name ?? '',
      phone: profile.phone ?? '',
      city: profile.city ?? business?.city ?? '',
      accountType: profile.account_type ?? business?.account_type ?? 'hotel',
    });
  };

  const saveEdit = async () => {
    if (!editTarget) return;
    setSaving(true);
    try {
      await updateProfile(editTarget.id, {
        first_name: editForm.firstName.trim() || null,
        last_name: editForm.lastName.trim() || null,
        phone: editForm.phone.trim() || null,
        city: editForm.city.trim() || null,
        account_type: editForm.accountType,
      });
      if (user?.id) {
        await logAdminAction({
          adminId: user.id,
          action: 'user.updated',
          targetType: 'profile',
          targetId: editTarget.id,
          details: {
            first_name: editForm.firstName.trim(),
            last_name: editForm.lastName.trim(),
            phone: editForm.phone.trim(),
            city: editForm.city.trim(),
            account_type: editForm.accountType,
          },
        });
      }
      toast.success('Profil mis à jour.');
      setEditTarget(null);
      await load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const confirmSuspend = async () => {
    if (!suspendTarget) return;
    const nextSuspended = !suspendTarget.is_suspended;
    setSuspending(true);
    try {
      await setUserSuspended(suspendTarget.id, nextSuspended);
      if (user?.id) {
        await logAdminAction({
          adminId: user.id,
          action: nextSuspended ? 'user.suspended' : 'user.reactivated',
          targetType: 'profile',
          targetId: suspendTarget.id,
          details: { email: suspendTarget.email, username: suspendTarget.username },
        });
      }
      toast.success(nextSuspended ? 'Compte suspendu.' : 'Compte réactivé.');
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
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-96" />
        </div>
        <Skeleton className="h-10 w-full" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} className="h-10 w-full" />
          ))}
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Gestion des utilisateurs</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Consultez, filtrez et modérez les comptes clients et professionnels de la plateforme.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge className="bg-muted text-muted-foreground">{filtered.length} compte(s)</Badge>
          <Button variant="outline" onClick={() => void load()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger les utilisateurs.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      <Card className="min-w-0 border-border shadow-card">
        <CardContent className="space-y-3 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par nom, nom d'utilisateur ou e-mail…"
              className="pl-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Select value={cityFilter} onValueChange={setCityFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Ville" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les villes</SelectItem>
                {cityOptions.map((city) => (
                  <SelectItem key={city} value={city}>
                    {city}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Catégorie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les catégories</SelectItem>
                {ACCOUNT_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Rôle" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les rôles</SelectItem>
                <SelectItem value="user">Utilisateur</SelectItem>
                <SelectItem value="admin">Administrateur</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="active">Actif</SelectItem>
                <SelectItem value="suspended">Suspendu</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0 border-border shadow-card">
        <CardContent className="min-w-0 p-0">
          {pageRows.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="Aucun utilisateur trouvé"
                description="Ajustez vos filtres ou votre recherche pour afficher d'autres comptes."
                icon={Users}
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setCityFilter('all');
                      setCategoryFilter('all');
                      setRoleFilter('all');
                      setStatusFilter('all');
                    }}
                  >
                    Réinitialiser les filtres
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Utilisateur</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Nom d'utilisateur</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">E-mail</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Téléphone</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Ville</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Type de compte</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Rôle</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Statut</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Inscription</th>
                    <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((profile) => {
                    const business = businessByOwner.get(profile.id);
                    const accountType = profile.account_type ?? business?.account_type ?? null;
                    const city = profile.city ?? business?.city ?? null;
                    return (
                      <tr key={profile.id} className="border-b border-border last:border-0">
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-8 w-8 shrink-0">
                              {profile.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
                              <AvatarFallback className="text-[11px]">
                                {initials(profile.first_name, profile.last_name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium">
                              {`${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim() || 'Sans nom'}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {profile.username ? `@${profile.username}` : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{profile.email ?? '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{profile.phone ?? '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{city ?? '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {accountType ? CATEGORY_LABEL[accountType] : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge
                            className={
                              profile.role === 'admin'
                                ? 'bg-primary/12 text-primary'
                                : 'bg-muted text-muted-foreground'
                            }
                          >
                            {profile.role === 'admin' ? 'Administrateur' : 'Utilisateur'}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge
                            className={
                              profile.is_suspended
                                ? 'bg-destructive/12 text-destructive'
                                : 'bg-primary/12 text-primary'
                            }
                          >
                            {profile.is_suspended ? 'Suspendu' : 'Actif'}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {formatDate(profile.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label="Actions du compte">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuLabel>Compte</DropdownMenuLabel>
                              <DropdownMenuItem onSelect={() => void openDetail(profile)}>
                                <Eye className="mr-2 h-4 w-4" />
                                Voir le détail
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openEdit(profile)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Modifier
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => setSuspendTarget(profile)}
                                className={profile.is_suspended ? '' : 'text-destructive'}
                              >
                                {profile.is_suspended ? (
                                  <>
                                    <CheckCircle2 className="mr-2 h-4 w-4" />
                                    Réactiver
                                  </>
                                ) : (
                                  <>
                                    <Ban className="mr-2 h-4 w-4" />
                                    Suspendre
                                  </>
                                )}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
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

      {filtered.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 md:flex-row">
          <p className="text-xs text-muted-foreground">
            Page {currentPage} sur {totalPages} · {filtered.length} compte(s)
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              Précédent
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            >
              Suivant
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <Sheet
        open={Boolean(detailProfile)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailProfile(null);
            setDetail(null);
          }
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="text-balance">
              {detailProfile
                ? `${detailProfile.first_name ?? ''} ${detailProfile.last_name ?? ''}`.trim() || 'Compte sans nom'
                : 'Détail du compte'}
            </SheetTitle>
            <SheetDescription className="text-pretty">
              Annonces, abonnement et historique de paiement du compte sélectionné.
            </SheetDescription>
          </SheetHeader>

          {detailProfile && (
            <div className="mt-4 space-y-5">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12 shrink-0">
                  {detailProfile.avatar_url && <AvatarImage src={detailProfile.avatar_url} alt="" />}
                  <AvatarFallback>{initials(detailProfile.first_name, detailProfile.last_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {detailProfile.username ? `@${detailProfile.username}` : 'Sans nom d’utilisateur'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    Inscrit le {formatDate(detailProfile.created_at)}
                  </p>
                </div>
                <Badge
                  className={`ml-auto shrink-0 ${
                    detailProfile.is_suspended ? 'bg-destructive/12 text-destructive' : 'bg-primary/12 text-primary'
                  }`}
                >
                  {detailProfile.is_suspended ? 'Suspendu' : 'Actif'}
                </Badge>
              </div>

              <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate">{detailProfile.email ?? '—'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate">{detailProfile.phone ?? '—'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate">
                    {detailProfile.city ?? businessByOwner.get(detailProfile.id)?.city ?? '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate">
                    {(() => {
                      const type =
                        detailProfile.account_type ?? businessByOwner.get(detailProfile.id)?.account_type ?? null;
                      return type ? CATEGORY_LABEL[type] : '—';
                    })()}
                  </span>
                </div>
              </div>

              {detailLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-32 w-full" />
                </div>
              ) : (
                <>
                  <div>
                    <h3 className="text-sm font-semibold">Abonnement</h3>
                    {detail?.subscription ? (
                      <div className="mt-2 rounded-lg border border-border p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-sm font-medium">
                            {detail.subscription.plan_name ?? 'Formule Mozice'}
                          </p>
                          <Badge className="shrink-0 bg-muted text-muted-foreground">
                            {SUBSCRIPTION_STATUS_LABEL[detail.subscription.status]}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Du {formatDate(detail.subscription.started_at)} au {formatDate(detail.subscription.expires_at)}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">Aucun abonnement enregistré.</p>
                    )}
                  </div>

                  <Separator />

                  <div>
                    <h3 className="text-sm font-semibold">Annonces ({detail?.listings.length ?? 0})</h3>
                    {detail && detail.listings.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {detail.listings.map((listing) => (
                          <li key={listing.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm">{listing.title}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {CATEGORY_LABEL[listing.category]} · {listing.city ?? '—'} ·{' '}
                                {formatDate(listing.created_at)}
                              </p>
                            </div>
                            <Badge className={`shrink-0 ${LISTING_STATUS_CLASS[listing.status]}`}>
                              {LISTING_STATUS_LABEL[listing.status]}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">Aucune annonce pour ce compte.</p>
                    )}
                  </div>

                  <Separator />

                  <div>
                    <h3 className="text-sm font-semibold">Historique de paiement</h3>
                    {detail && detail.payments.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {detail.payments.map((payment) => (
                          <li key={payment.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">
                                {formatCurrency(Number(payment.amount), payment.currency)}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {payment.plan_name ?? 'Abonnement'} ·{' '}
                                {formatDate(payment.paid_at ?? payment.created_at)}
                              </p>
                            </div>
                            <Badge
                              className={`shrink-0 ${
                                PAYMENT_STATUS_CLASS[payment.status] ?? 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {PAYMENT_STATUS_LABEL[payment.status] ?? payment.status}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">Aucun paiement enregistré.</p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Modifier le compte</DialogTitle>
            <DialogDescription className="text-pretty">
              Mettez à jour les informations du profil. Le rôle ne peut pas être modifié ici.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-first-name">Prénom</Label>
                <Input
                  id="edit-first-name"
                  value={editForm.firstName}
                  onChange={(event) => setEditForm((form) => ({ ...form, firstName: event.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-last-name">Nom</Label>
                <Input
                  id="edit-last-name"
                  value={editForm.lastName}
                  onChange={(event) => setEditForm((form) => ({ ...form, lastName: event.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-phone">Téléphone</Label>
              <Input
                id="edit-phone"
                value={editForm.phone}
                onChange={(event) => setEditForm((form) => ({ ...form, phone: event.target.value }))}
                placeholder="+242 06 000 00 00"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-city">Ville</Label>
              <Input
                id="edit-city"
                value={editForm.city}
                onChange={(event) => setEditForm((form) => ({ ...form, city: event.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-account-type">Type de compte</Label>
              <Select
                value={editForm.accountType}
                onValueChange={(value) => setEditForm((form) => ({ ...form, accountType: value as AccountType }))}
              >
                <SelectTrigger id="edit-account-type">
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
              <Label htmlFor="edit-role">Rôle</Label>
              <Input id="edit-role" value={editTarget?.role === 'admin' ? 'Administrateur' : 'Utilisateur'} disabled readOnly />
              <p className="text-[11px] text-pretty text-muted-foreground">
                Le rôle administrateur ne peut pas être attribué depuis l'interface.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Annuler
            </Button>
            <Button disabled={saving} onClick={() => void saveEdit()}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(suspendTarget)} onOpenChange={(open) => !open && setSuspendTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {suspendTarget?.is_suspended ? 'Réactiver ce compte ?' : 'Suspendre ce compte ?'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              {suspendTarget?.is_suspended
                ? "Le professionnel pourra de nouveau accéder à son espace et publier des annonces."
                : "Le compte ne pourra plus se connecter ni publier d'annonces. Les données sont conservées et l'action est réversible."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={suspending}
              onClick={(event) => {
                event.preventDefault();
                void confirmSuspend();
              }}
            >
              {suspending ? 'Traitement…' : suspendTarget?.is_suspended ? 'Réactiver' : 'Suspendre'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3">
        <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <p className="text-[11px] text-pretty text-muted-foreground">
          Les modifications de compte sont journalisées dans le journal d'audit. Le rôle administrateur ne peut pas être
          attribué depuis l'interface.
        </p>
      </div>
    </div>
  );
}

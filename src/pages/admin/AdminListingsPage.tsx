import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Building2,
  CheckCircle2,
  ImageOff,
  MapPin,
  MapPinned,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Route,
  Search,
  Star,
  Trash2,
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
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { deleteListingCascade, logAdminAction } from '@/services/api';
import {
  ACCOUNT_TYPES,
  CATEGORY_LABEL,
  LISTING_STATUS_CLASS,
  LISTING_STATUS_LABEL,
} from '@/lib/constants';
import { formatCurrency, formatDate, primaryPrice } from '@/lib/format';
import type { Json } from '@/types/database.types';
import type { City, Listing, ListingStatus } from '@/types/types';

const TABS = [
  { value: 'pending', label: 'En attente' },
  { value: 'published', label: 'Publiées' },
  { value: 'rejected', label: 'Rejetées' },
  { value: 'suspended', label: 'Suspendues' },
  { value: 'draft', label: 'Brouillons' },
  { value: 'all', label: 'Toutes' },
] as const;

type TabValue = (typeof TABS)[number]['value'];

interface AdminListing extends Listing {
  business_name: string | null;
  image_url: string | null;
}

interface DistrictRow {
  id: string;
  name: string;
  city_id: string;
  cities: { name: string } | null;
}

interface StreetRow {
  street: string;
  count: number;
}

export default function AdminListingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [listings, setListings] = useState<AdminListing[]>([]);
  const [tab, setTab] = useState<TabValue>('pending');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<AdminListing | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminListing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [cities, setCities] = useState<City[]>([]);
  const [districts, setDistricts] = useState<DistrictRow[]>([]);
  const [streets, setStreets] = useState<StreetRow[]>([]);
  const [geoLoading, setGeoLoading] = useState(true);
  const [geoBusy, setGeoBusy] = useState(false);
  const [cityName, setCityName] = useState('');
  const [cityCountry, setCityCountry] = useState('Congo');
  const [districtName, setDistrictName] = useState('');
  const [districtCityId, setDistrictCityId] = useState('');
  const [geoDelete, setGeoDelete] = useState<{ type: 'city' | 'district'; id: string; name: string } | null>(null);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: queryError } = await supabase
        .from('listings')
        .select('*, businesses!listings_business_id_fkey(name), listing_images!listing_images_listing_id_fkey(url, sort_order)')
        .order('created_at', { ascending: false })
        .limit(300);
      if (queryError) throw queryError;
      setListings(
        (Array.isArray(data) ? data : []).map((row) => {
          const { businesses, listing_images, ...listing } = row as unknown as Listing & {
            businesses: { name: string } | null;
            listing_images: { url: string; sort_order: number }[] | null;
          };
          const images = Array.isArray(listing_images)
            ? [...listing_images].sort((a, b) => a.sort_order - b.sort_order)
            : [];
          return { ...listing, business_name: businesses?.name ?? null, image_url: images[0]?.url ?? null };
        }),
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadGeo = useCallback(async () => {
    setGeoLoading(true);
    try {
      const [cityRes, districtRes, streetRes] = await Promise.all([
        supabase.from('cities').select('*').order('name').limit(300),
        supabase.from('districts').select('*, cities!districts_city_id_fkey(name)').order('name').limit(500),
        supabase.from('listings').select('street').not('street', 'is', null).limit(1000),
      ]);
      const firstError = cityRes.error ?? districtRes.error ?? streetRes.error;
      if (firstError) throw firstError;

      setCities(Array.isArray(cityRes.data) ? cityRes.data : []);
      setDistricts(Array.isArray(districtRes.data) ? (districtRes.data as DistrictRow[]) : []);

      const counts = new Map<string, number>();
      (Array.isArray(streetRes.data) ? streetRes.data : []).forEach((row) => {
        const value = (row as { street: string | null }).street?.trim();
        if (!value) return;
        counts.set(value, (counts.get(value) ?? 0) + 1);
      });
      setStreets(
        Array.from(counts.entries())
          .map(([street, count]) => ({ street, count }))
          .sort((a, b) => b.count - a.count || a.street.localeCompare(b.street, 'fr')),
      );
    } catch (err) {
      toast.error(`Référentiel indisponible : ${(err as Error).message}`);
    } finally {
      setGeoLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadListings();
    void loadGeo();
  }, [loadListings, loadGeo]);

  const logAction = useCallback(
    async (action: string, targetType: string, targetId: string, details: Json) => {
      if (!user?.id) return;
      await logAdminAction({ adminId: user.id, action, targetType, targetId, details });
    },
    [user],
  );

  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    listings.forEach((listing) => {
      if (listing.city) set.add(listing.city);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [listings]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: listings.length };
    listings.forEach((listing) => {
      map[listing.status] = (map[listing.status] ?? 0) + 1;
    });
    return map;
  }, [listings]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return listings.filter((listing) => {
      const matchesTab = tab === 'all' || listing.status === tab;
      const matchesCategory = categoryFilter === 'all' || listing.category === categoryFilter;
      const matchesCity = cityFilter === 'all' || listing.city === cityFilter;
      const matchesSearch =
        !term ||
        listing.title.toLowerCase().includes(term) ||
        (listing.business_name ?? '').toLowerCase().includes(term);
      return matchesTab && matchesCategory && matchesCity && matchesSearch;
    });
  }, [listings, tab, categoryFilter, cityFilter, search]);

  const updateStatus = async (listing: AdminListing, status: ListingStatus, action: string) => {
    setBusyId(listing.id);
    try {
      const { error: updateError } = await supabase
        .from('listings')
        .update({ status, rejection_reason: null, updated_at: new Date().toISOString() })
        .eq('id', listing.id);
      if (updateError) throw updateError;
      await logAction(action, 'listing', listing.id, { title: listing.title, status });
      toast.success(
        status === 'published'
          ? 'Annonce validée et publiée.'
          : status === 'suspended'
            ? 'Annonce suspendue.'
            : 'Statut mis à jour.',
      );
      await loadListings();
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

      await logAction('listing.rejected', 'listing', rejectTarget.id, { title: rejectTarget.title, reason });
      toast.success('Annonce rejetée et professionnel notifié.');
      setRejectTarget(null);
      setRejectReason('');
      await loadListings();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setRejecting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteListingCascade(deleteTarget.id);
      await logAction('listing.deleted', 'listing', deleteTarget.id, { title: deleteTarget.title });
      toast.success('Annonce supprimée définitivement.');
      setDeleteTarget(null);
      await loadListings();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const toggleSponsored = async (listing: AdminListing, value: boolean) => {
    setBusyId(listing.id);
    setListings((rows) => rows.map((row) => (row.id === listing.id ? { ...row, is_sponsored: value } : row)));
    try {
      const { error: updateError } = await supabase
        .from('listings')
        .update({ is_sponsored: value, updated_at: new Date().toISOString() })
        .eq('id', listing.id);
      if (updateError) throw updateError;
      await logAction('listing.sponsorship_changed', 'listing', listing.id, {
        title: listing.title,
        is_sponsored: value,
      });
      toast.success(value ? 'Annonce sponsorisée.' : 'Sponsorisation retirée.');
    } catch (err) {
      setListings((rows) =>
        rows.map((row) => (row.id === listing.id ? { ...row, is_sponsored: !value } : row)),
      );
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const addCity = async () => {
    const name = cityName.trim();
    if (!name) {
      toast.error('Le nom de la ville est obligatoire.');
      return;
    }
    setGeoBusy(true);
    try {
      const { data, error: insertError } = await supabase
        .from('cities')
        .insert({ name, country: cityCountry.trim() || 'Congo' })
        .select('id')
        .maybeSingle();
      if (insertError) throw insertError;
      await logAction('city.created', 'city', data?.id ?? name, { name });
      toast.success('Ville ajoutée.');
      setCityName('');
      await loadGeo();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setGeoBusy(false);
    }
  };

  const addDistrict = async () => {
    const name = districtName.trim();
    if (!name || !districtCityId) {
      toast.error('Le nom du quartier et la ville sont obligatoires.');
      return;
    }
    setGeoBusy(true);
    try {
      const { data, error: insertError } = await supabase
        .from('districts')
        .insert({ name, city_id: districtCityId })
        .select('id')
        .maybeSingle();
      if (insertError) throw insertError;
      await logAction('district.created', 'district', data?.id ?? name, { name, city_id: districtCityId });
      toast.success('Quartier ajouté.');
      setDistrictName('');
      await loadGeo();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setGeoBusy(false);
    }
  };

  const confirmGeoDelete = async () => {
    if (!geoDelete) return;
    setGeoBusy(true);
    try {
      const { error: deleteError } =
        geoDelete.type === 'city'
          ? await supabase.from('cities').delete().eq('id', geoDelete.id)
          : await supabase.from('districts').delete().eq('id', geoDelete.id);
      if (deleteError) throw deleteError;
      await logAction(`${geoDelete.type}.deleted`, geoDelete.type, geoDelete.id, { name: geoDelete.name });
      toast.success(geoDelete.type === 'city' ? 'Ville supprimée.' : 'Quartier supprimé.');
      setGeoDelete(null);
      await loadGeo();
    } catch (err) {
      toast.error(
        `Suppression impossible : ${(err as Error).message}. Vérifiez qu'aucune annonce n'utilise cette entrée.`,
      );
    } finally {
      setGeoBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Annonces & modération</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Validez, rejetez ou suspendez les annonces soumises et gérez le référentiel géographique.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge className="bg-warning/15 text-warning">{counts.pending ?? 0} en attente</Badge>
          <Button variant="outline" onClick={() => void loadListings()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger les annonces.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void loadListings()}>
            Réessayer
          </Button>
        </div>
      )}

      <Card className="min-w-0 border-border shadow-card">
        <CardContent className="space-y-3 p-4">
          <div className="grid gap-2 md:grid-cols-3">
            <div className="relative md:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher une annonce…"
                className="pl-9"
              />
            </div>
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
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={(value) => setTab(value as TabValue)}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          {TABS.map((item) => (
            <TabsTrigger key={item.value} value={item.value} className="shrink-0">
              {item.label}
              <span className="ml-1.5 text-[11px] text-muted-foreground">{counts[item.value] ?? 0}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {TABS.map((item) => (
          <TabsContent key={item.value} value={item.value} className="mt-3">
            <Card className="min-w-0 border-border shadow-card">
              <CardContent className="min-w-0 p-0">
                {filtered.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      title="Aucune annonce dans cette vue"
                      description="Aucune annonce ne correspond au statut et aux filtres sélectionnés."
                      icon={item.value === 'pending' ? CheckCircle2 : ImageOff}
                    />
                  </div>
                ) : (
                  <div className="min-w-0 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Photo</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Titre</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Professionnel</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Catégorie</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Localisation</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Prix</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Statut</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Sponsorisé</th>
                          <th className="whitespace-nowrap px-4 py-2 font-medium">Date</th>
                          <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((listing) => {
                          const price = primaryPrice(listing);
                          return (
                            <tr key={listing.id} className="border-b border-border last:border-0">
                              <td className="whitespace-nowrap px-4 py-2">
                                {listing.image_url ? (
                                  <img
                                    src={listing.image_url}
                                    alt=""
                                    className="h-10 w-14 rounded-md border border-border object-cover"
                                    loading="lazy"
                                  />
                                ) : (
                                  <span className="flex h-10 w-14 items-center justify-center rounded-md border border-dashed border-border bg-muted text-muted-foreground">
                                    <ImageOff className="h-4 w-4" />
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap max-w-[220px] px-4 py-2">
                                <span className="block truncate font-medium">{listing.title}</span>
                                {listing.rejection_reason && (
                                  <span className="block truncate text-[11px] text-destructive">
                                    {listing.rejection_reason}
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap max-w-[180px] px-4 py-2">
                                <span className="block truncate text-muted-foreground">
                                  {listing.business_name ?? '—'}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                                {CATEGORY_LABEL[listing.category]}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                                {listing.city ?? '—'}
                                {listing.district ? ` · ${listing.district}` : ''}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                                {price.amount === null
                                  ? '—'
                                  : `${formatCurrency(price.amount, listing.currency)} ${price.unit}`}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2">
                                <Badge className={LISTING_STATUS_CLASS[listing.status]}>
                                  {LISTING_STATUS_LABEL[listing.status]}
                                </Badge>
                              </td>
                              <td className="whitespace-nowrap px-4 py-2">
                                <Switch
                                  checked={listing.is_sponsored}
                                  disabled={busyId === listing.id}
                                  onCheckedChange={(checked) => void toggleSponsored(listing, checked)}
                                  aria-label={`Sponsoriser ${listing.title}`}
                                />
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                                {formatDate(listing.created_at)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 text-right">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label="Actions sur l'annonce">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-52">
                                    <DropdownMenuLabel>Modération</DropdownMenuLabel>
                                    <DropdownMenuItem
                                      disabled={busyId === listing.id || listing.status === 'published'}
                                      onSelect={() => void updateStatus(listing, 'published', 'listing.approved')}
                                    >
                                      <CheckCircle2 className="mr-2 h-4 w-4" />
                                      Valider
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setRejectTarget(listing);
                                        setRejectReason('');
                                      }}
                                    >
                                      <XCircle className="mr-2 h-4 w-4" />
                                      Rejeter
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={busyId === listing.id || listing.status === 'suspended'}
                                      onSelect={() => void updateStatus(listing, 'suspended', 'listing.suspended')}
                                    >
                                      <Ban className="mr-2 h-4 w-4" />
                                      Suspendre
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-destructive"
                                      onSelect={() => setDeleteTarget(listing)}
                                    >
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Supprimer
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
          </TabsContent>
        ))}
      </Tabs>

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <MapPinned className="h-4 w-4 text-primary" />
            Référentiel géographique
          </CardTitle>
        </CardHeader>
        <CardContent className="min-w-0">
          <Tabs defaultValue="cities">
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
              <TabsTrigger value="cities" className="shrink-0">
                Villes
              </TabsTrigger>
              <TabsTrigger value="districts" className="shrink-0">
                Quartiers
              </TabsTrigger>
              <TabsTrigger value="streets" className="shrink-0">
                Ruelles
              </TabsTrigger>
            </TabsList>

            <TabsContent value="cities" className="mt-3 space-y-3">
              <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                <Input
                  value={cityName}
                  onChange={(event) => setCityName(event.target.value)}
                  placeholder="Nom de la ville"
                  aria-label="Nom de la ville"
                />
                <Input
                  value={cityCountry}
                  onChange={(event) => setCityCountry(event.target.value)}
                  placeholder="Pays"
                  aria-label="Pays"
                />
                <Button disabled={geoBusy} onClick={() => void addCity()}>
                  <Plus className="mr-2 h-4 w-4" />
                  Ajouter
                </Button>
              </div>
              {geoLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : cities.length === 0 ? (
                <EmptyState
                  title="Aucune ville enregistrée"
                  description="Ajoutez une ville pour permettre aux professionnels de renseigner leur localisation."
                  icon={Building2}
                />
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {cities.map((city) => (
                    <li key={city.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{city.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{city.country}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-destructive"
                        aria-label={`Supprimer ${city.name}`}
                        onClick={() => setGeoDelete({ type: 'city', id: city.id, name: city.name })}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="districts" className="mt-3 space-y-3">
              <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                <Input
                  value={districtName}
                  onChange={(event) => setDistrictName(event.target.value)}
                  placeholder="Nom du quartier"
                  aria-label="Nom du quartier"
                />
                <Select value={districtCityId} onValueChange={setDistrictCityId}>
                  <SelectTrigger aria-label="Ville du quartier">
                    <SelectValue placeholder="Ville" />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map((city) => (
                      <SelectItem key={city.id} value={city.id}>
                        {city.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button disabled={geoBusy} onClick={() => void addDistrict()}>
                  <Plus className="mr-2 h-4 w-4" />
                  Ajouter
                </Button>
              </div>
              {geoLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : districts.length === 0 ? (
                <EmptyState
                  title="Aucun quartier enregistré"
                  description="Ajoutez des quartiers rattachés à une ville pour affiner la recherche."
                  icon={MapPin}
                />
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {districts.map((district) => (
                    <li key={district.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{district.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {district.cities?.name ?? 'Ville inconnue'}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-destructive"
                        aria-label={`Supprimer ${district.name}`}
                        onClick={() => setGeoDelete({ type: 'district', id: district.id, name: district.name })}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="streets" className="mt-3 space-y-3">
              <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
                <Route className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <p className="text-xs text-pretty text-muted-foreground">
                  Les ruelles ne sont pas stockées dans un référentiel : le nom de la rue est saisi librement par le
                  professionnel lors de la création de son annonce. Voici les valeurs actuellement utilisées sur la
                  plateforme.
                </p>
              </div>
              {geoLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : streets.length === 0 ? (
                <EmptyState
                  title="Aucune ruelle renseignée"
                  description="Les noms de rue apparaîtront ici dès qu'un professionnel les renseignera."
                  icon={Route}
                />
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {streets.map((street) => (
                    <li key={street.street} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0 truncate text-sm">{street.street}</span>
                      <Badge className="shrink-0 bg-muted text-muted-foreground">
                        {street.count} annonce(s)
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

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
              Le motif est obligatoire et sera transmis au professionnel dans une notification.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="listing-reject-reason">Motif du rejet</Label>
            <Textarea
              id="listing-reject-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Ex. photos manquantes, description incomplète, adresse non conforme…"
              rows={4}
            />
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
              {rejecting ? 'Rejet en cours…' : 'Confirmer le rejet'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer définitivement cette annonce ?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              « {deleteTarget?.title} » sera supprimée avec ses photos et son menu. Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? 'Suppression…' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(geoDelete)} onOpenChange={(open) => !open && setGeoDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {geoDelete?.type === 'city' ? 'Supprimer cette ville ?' : 'Supprimer ce quartier ?'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              « {geoDelete?.name} » sera retiré du référentiel. Les annonces existantes conservent la valeur saisie.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={geoBusy}
              onClick={(event) => {
                event.preventDefault();
                void confirmGeoDelete();
              }}
            >
              {geoBusy ? 'Suppression…' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3">
        <Star className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <p className="text-[11px] text-pretty text-muted-foreground">
          La sponsorisation met l'annonce en avant dans les résultats de recherche. Chaque action de modération est
          enregistrée dans le journal d'audit.
        </p>
      </div>
    </div>
  );
}

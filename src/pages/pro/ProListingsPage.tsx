import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, ImageOff, Loader2, Pencil, Plus, Power, Search, Tag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { deleteListingCascade, fetchMyImages, fetchMyListings, updateListing } from '@/services/api';
import { CATEGORY_LABEL, LISTING_STATUS_CLASS, LISTING_STATUS_LABEL } from '@/lib/constants';
import { formatCurrency, primaryPrice } from '@/lib/format';
import type { Listing, ListingStatus } from '@/types/types';

type StatusFilter = 'all' | ListingStatus;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Toutes' },
  { value: 'published', label: 'Publiée' },
  { value: 'pending', label: 'En attente' },
  { value: 'draft', label: 'Brouillon' },
  { value: 'rejected', label: 'Rejetée' },
  { value: 'suspended', label: 'Suspendue' },
];

export default function ProListingsPage() {
  const { user } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [listingRows, imageRows] = await Promise.all([fetchMyListings(user.id), fetchMyImages(user.id)]);
      setListings(Array.isArray(listingRows) ? listingRows : []);
      const map: Record<string, string> = {};
      [...(Array.isArray(imageRows) ? imageRows : [])]
        .sort((a, b) => a.sort_order - b.sort_order)
        .forEach((image) => {
          if (!map[image.listing_id]) map[image.listing_id] = image.url;
        });
      setCovers(map);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return listings.filter((listing) => {
      if (status !== 'all' && listing.status !== status) return false;
      if (!term) return true;
      return (
        listing.title.toLowerCase().includes(term) ||
        (listing.city ?? '').toLowerCase().includes(term) ||
        (listing.district ?? '').toLowerCase().includes(term)
      );
    });
  }, [listings, status, search]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: listings.length };
    listings.forEach((listing) => {
      map[listing.status] = (map[listing.status] ?? 0) + 1;
    });
    return map;
  }, [listings]);

  const toggleVisibility = async (listing: Listing) => {
    const isVisible = listing.status === 'published';
    setBusyId(listing.id);
    try {
      if (isVisible) {
        await updateListing(listing.id, { status: 'draft' });
        toast.success('Annonce désactivée : elle n’est plus visible publiquement.');
      } else {
        await updateListing(listing.id, { status: 'pending' });
        toast.success('Annonce soumise à validation.');
      }
      await load();
    } catch (err) {
      toast.error(`Action impossible : ${(err as Error).message}`);
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteListingCascade(deleteTarget.id);
      toast.success('Annonce supprimée définitivement.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(`Suppression impossible : ${(err as Error).message}`);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Mes annonces</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Gérez vos annonces, leur statut de publication et leur visibilité.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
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
          <p className="text-sm font-medium text-destructive">Impossible de charger vos annonces.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs value={status} onValueChange={(value) => setStatus(value as StatusFilter)} className="min-w-0">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 md:w-auto">
            {FILTERS.map((filter) => (
              <TabsTrigger key={filter.value} value={filter.value} className="text-xs">
                {filter.label}
                <span className="ml-1.5 text-[10px] text-muted-foreground">{counts[filter.value] ?? 0}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-full md:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher une annonce…"
            className="pl-9"
            aria-label="Rechercher une annonce"
          />
        </div>
      </div>

      {listings.length === 0 ? (
        <EmptyState
          title="Aucune annonce pour le moment"
          description="Créez votre première annonce pour être visible auprès des clients Mozice."
          icon={Tag}
          action={
            <Button asChild>
              <Link to="/pro/listings/new">
                <Plus className="mr-2 h-4 w-4" />
                Créer ma première annonce
              </Link>
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Aucun résultat"
          description="Aucune annonce ne correspond à ce filtre ou à cette recherche."
          icon={Search}
          action={
            <Button
              variant="outline"
              onClick={() => {
                setStatus('all');
                setSearch('');
              }}
            >
              Réinitialiser les filtres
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
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Photo</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Titre</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Catégorie</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Ville / quartier</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Prix</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Statut</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-medium">Vues</th>
                    <th className="whitespace-nowrap px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((listing) => {
                    const price = primaryPrice(listing);
                    const cover = covers[listing.id];
                    return (
                      <tr key={listing.id} className="border-b border-border last:border-0">
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex h-11 w-14 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
                            {cover ? (
                              <img src={cover} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <ImageOff className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                        </td>
                        <td className="max-w-[220px] px-4 py-3">
                          <Link
                            to={`/pro/listings/${listing.id}/edit`}
                            className="block truncate font-medium hover:text-primary"
                          >
                            {listing.title}
                          </Link>
                          {listing.rejection_reason && (
                            <p className="truncate text-[11px] text-destructive">{listing.rejection_reason}</p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {CATEGORY_LABEL[listing.category]}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {[listing.city, listing.district].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {price.amount === null ? '—' : `${formatCurrency(price.amount, listing.currency)} ${price.unit}`}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge className={LISTING_STATUS_CLASS[listing.status]}>
                            {LISTING_STATUS_LABEL[listing.status]}
                          </Badge>
                        </td>
                        <td className="tabular whitespace-nowrap px-4 py-3">
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Eye className="h-3.5 w-3.5" />
                            {listing.views_count}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button asChild variant="ghost" size="sm">
                              <Link to={`/pro/listings/${listing.id}/edit`}>
                                <Pencil className="mr-1 h-3.5 w-3.5" />
                                Modifier
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busyId === listing.id}
                              onClick={() => void toggleVisibility(listing)}
                            >
                              {busyId === listing.id ? (
                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Power className="mr-1 h-3.5 w-3.5" />
                              )}
                              {listing.status === 'published' ? 'Désactiver' : 'Activer'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setDeleteTarget(listing)}
                            >
                              <Trash2 className="mr-1 h-3.5 w-3.5" />
                              Supprimer
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border px-4 py-2.5 text-[11px] text-pretty text-muted-foreground">
              « Activer » soumet l'annonce à la validation de l'équipe Mozice ; « Désactiver » la repasse en brouillon
              et la masque immédiatement du public.
            </p>
          </CardContent>
        </Card>
      )}

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette annonce ?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              « {deleteTarget?.title} » sera supprimée définitivement, avec ses photos et son menu. Cette action est
              irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? 'Suppression…' : 'Supprimer définitivement'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

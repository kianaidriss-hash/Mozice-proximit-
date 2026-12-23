import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Image as ImageIcon, ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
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
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ImageUploader } from '@/components/common/ImageUploader';
import { useAuth } from '@/contexts/AuthContext';
import {
  addListingImage,
  deleteListingImage,
  fetchMyImages,
  fetchMyListings,
  removeStorageImage,
  setPrimaryListingImage,
} from '@/services/api';
import type { Listing, ListingImage } from '@/types/types';

export default function ProGalleryPage() {
  const { user } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [images, setImages] = useState<ListingImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addTarget, setAddTarget] = useState<Listing | null>(null);
  const [newImages, setNewImages] = useState<string[]>([]);
  const [savingImages, setSavingImages] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ListingImage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [listingRows, imageRows] = await Promise.all([fetchMyListings(user.id), fetchMyImages(user.id)]);
      setListings(Array.isArray(listingRows) ? listingRows : []);
      setImages(Array.isArray(imageRows) ? imageRows : []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<string, ListingImage[]>();
    [...images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .forEach((image) => {
        const list = map.get(image.listing_id) ?? [];
        list.push(image);
        map.set(image.listing_id, list);
      });
    return map;
  }, [images]);

  const totalImages = images.length;

  const handleSetPrimary = async (image: ListingImage) => {
    setBusyId(image.id);
    try {
      await setPrimaryListingImage(image.listing_id, image.id);
      toast.success('Photo définie comme principale.');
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
      await deleteListingImage(deleteTarget.id);
      await removeStorageImage(deleteTarget.url);
      toast.success('Photo supprimée.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(`Suppression impossible : ${(err as Error).message}`);
    } finally {
      setDeleting(false);
    }
  };

  const openAddDialog = (listing: Listing) => {
    setAddTarget(listing);
    setNewImages([]);
  };

  const confirmAdd = async () => {
    if (!addTarget || newImages.length === 0) {
      setAddTarget(null);
      return;
    }
    setSavingImages(true);
    try {
      const existing = grouped.get(addTarget.id)?.length ?? 0;
      for (const [index, url] of newImages.entries()) {
        await addListingImage(addTarget.id, url, existing + index);
      }
      toast.success(`${newImages.length} photo(s) ajoutée(s).`);
      setAddTarget(null);
      setNewImages([]);
      await load();
    } catch (err) {
      toast.error(`Ajout impossible : ${(err as Error).message}`);
    } finally {
      setSavingImages(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Galerie photos</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Toutes les photos de vos annonces, classées par établissement. {totalImages} photo(s) au total.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button asChild variant="outline">
            <Link to="/pro/listings">Mes annonces</Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger la galerie.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      {listings.length === 0 ? (
        <EmptyState
          title="Aucune annonce à illustrer"
          description="Créez une annonce pour commencer à ajouter des photos."
          icon={ImageIcon}
          action={
            <Button asChild>
              <Link to="/pro/listings/new">Créer une annonce</Link>
            </Button>
          }
        />
      ) : totalImages === 0 ? (
        <EmptyState
          title="Aucune photo pour le moment"
          description="Ajoutez des photos à vos annonces : elles multiplient les prises de contact."
          icon={ImagePlus}
          action={
            <Button onClick={() => openAddDialog(listings[0])}>
              <ImagePlus className="mr-2 h-4 w-4" />
              Ajouter des photos
            </Button>
          }
        />
      ) : null}

      {listings.map((listing) => {
        const listingImages = grouped.get(listing.id) ?? [];
        if (totalImages === 0) return null;
        return (
          <Card key={listing.id} className="min-w-0 border-border shadow-card">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
              <div className="min-w-0">
                <CardTitle className="truncate text-base">{listing.title}</CardTitle>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {listingImages.length} photo(s) · {listingImages.length === 0 ? 'aucune couverture' : 'couverture définie'}
                </p>
              </div>
              <Button variant="outline" size="sm" className="shrink-0" onClick={() => openAddDialog(listing)}>
                <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
                Ajouter des photos
              </Button>
            </CardHeader>
            <CardContent>
              {listingImages.length === 0 ? (
                <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                  Aucune photo pour cette annonce.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {listingImages.map((image, index) => (
                    <div key={image.id} className="min-w-0 space-y-2">
                      <div className="relative aspect-[4/3] overflow-hidden rounded-md border border-border bg-muted">
                        <img src={image.url} alt={`Photo ${index + 1} de ${listing.title}`} className="h-full w-full object-cover" />
                        {index === 0 && (
                          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded bg-card/90 px-1.5 py-0.5 text-[10px] font-medium">
                            <Star className="h-2.5 w-2.5 text-primary" />
                            Principale
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={index === 0 || busyId === image.id}
                          onClick={() => void handleSetPrimary(image)}
                        >
                          {busyId === image.id ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Star className="mr-1.5 h-3.5 w-3.5" />
                          )}
                          Définir comme principale
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(image)}
                        >
                          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                          Supprimer
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={Boolean(addTarget)} onOpenChange={(open) => (!open ? setAddTarget(null) : undefined)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajouter des photos</DialogTitle>
            <DialogDescription className="text-pretty">
              {addTarget?.title} — les nouvelles photos sont ajoutées à la fin de la galerie.
            </DialogDescription>
          </DialogHeader>
          <ImageUploader
            userId={user?.id ?? ''}
            images={newImages}
            onChange={setNewImages}
            max={Math.max(1, 8 - (addTarget ? (grouped.get(addTarget.id)?.length ?? 0) : 0))}
          />
          <DialogFooter className="flex-col gap-2 md:flex-row">
            <Button type="button" variant="outline" onClick={() => setAddTarget(null)} disabled={savingImages}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void confirmAdd()} disabled={savingImages || newImages.length === 0}>
              {savingImages ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {savingImages ? 'Ajout…' : `Ajouter ${newImages.length || ''}`.trim()}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette photo ?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              La photo sera retirée de l'annonce et supprimée du stockage. Cette action est irréversible.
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
              {deleting ? 'Suppression…' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

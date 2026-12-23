import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ListingCard } from '@/components/public/ListingCard';
import { useAuth } from '@/contexts/AuthContext';
import { fetchFavorites, toggleFavorite } from '@/services/api';
import type { ListingCardData } from '@/types/types';

export default function FavoritesPage() {
  const { user, loading: authLoading } = useAuth();
  const [favorites, setFavorites] = useState<ListingCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setFavorites([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchFavorites(user.id);
      setFavorites(data);
    } catch (loadError) {
      setFavorites([]);
      setError((loadError as Error).message || 'Le chargement de vos favoris a échoué.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadFavorites();
  }, [loadFavorites]);

  const handleToggleFavorite = async (listing: ListingCardData) => {
    if (!user) {
      toast.error('Connectez-vous pour enregistrer vos favoris.');
      return;
    }
    const previous = favorites;
    setFavorites((current) => current.filter((item) => item.id !== listing.id));
    try {
      await toggleFavorite(user.id, listing.id, true);
      toast.success('Annonce retirée de vos favoris.');
    } catch (favoriteError) {
      setFavorites(previous);
      toast.error((favoriteError as Error).message || 'La mise à jour des favoris a échoué.');
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6">
        <Skeleton className="h-7 w-40" />
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
              <div className="space-y-2 p-3.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10 md:px-6 md:py-16">
        <Card className="border-border bg-card shadow-card">
          <CardContent className="flex flex-col items-center gap-4 px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Heart className="h-6 w-6" />
            </span>
            <div className="max-w-md">
              <h1 className="text-xl font-bold text-balance md:text-2xl">Vos favoris vous attendent</h1>
              <p className="mt-2 text-sm text-pretty text-muted-foreground">
                Connectez-vous pour enregistrer vos annonces préférées et les retrouver sur tous vos appareils.
              </p>
            </div>
            <Button asChild className="min-h-12 gap-2">
              <Link to="/login">
                <LogIn className="h-4 w-4" />
                Se connecter
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Mon espace</p>
        <h1 className="text-xl font-bold text-balance md:text-3xl">Mes favoris</h1>
        <p className="text-sm text-pretty text-muted-foreground">
          {loading
            ? 'Chargement de vos annonces enregistrées…'
            : `${favorites.length} annonce${favorites.length > 1 ? 's' : ''} enregistrée${
                favorites.length > 1 ? 's' : ''
              }`}
        </p>
      </div>

      {loading && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
              <div className="space-y-2 p-3.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="mt-6 flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-pretty">Impossible de charger vos favoris. {error}</p>
          <Button variant="outline" onClick={() => void loadFavorites()} className="shrink-0">
            Réessayer
          </Button>
        </div>
      )}

      {!loading && !error && favorites.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title="Aucun favori pour le moment"
            description="Parcourez les annonces et touchez le cœur pour les enregistrer ici."
            icon={Heart}
            action={
              <Button asChild className="gap-2">
                <Link to="/hotels">Découvrir les hôtels</Link>
              </Button>
            }
          />
        </div>
      )}

      {!loading && !error && favorites.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {favorites.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              isFavorite
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}

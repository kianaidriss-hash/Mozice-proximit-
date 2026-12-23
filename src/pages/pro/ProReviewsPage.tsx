import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareQuote, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { fetchBusinessReviews, fetchMyBusiness, fetchMyListings } from '@/services/api';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Listing, Review } from '@/types/types';

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            'h-3.5 w-3.5',
            star <= Math.round(value) ? 'fill-primary text-primary' : 'text-muted-foreground/40',
          )}
        />
      ))}
    </span>
  );
}

export default function ProReviewsPage() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<(Review & { listing_title: string | null })[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [listingFilter, setListingFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [biz, listingRows] = await Promise.all([fetchMyBusiness(user.id), fetchMyListings(user.id)]);
      setListings(Array.isArray(listingRows) ? listingRows : []);
      if (biz) {
        const reviewRows = await fetchBusinessReviews(biz.id);
        setReviews(Array.isArray(reviewRows) ? reviewRows : []);
      } else {
        setReviews([]);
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

  const average = useMemo(() => {
    if (reviews.length === 0) return 0;
    return reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  }, [reviews]);

  const distribution = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviews.forEach((review) => {
      counts[review.rating] = (counts[review.rating] ?? 0) + 1;
    });
    return [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      count: counts[rating] ?? 0,
      percent: reviews.length ? Math.round(((counts[rating] ?? 0) / reviews.length) * 100) : 0,
    }));
  }, [reviews]);

  const filtered = useMemo(
    () =>
      reviews.filter((review) => {
        if (listingFilter !== 'all' && review.listing_id !== listingFilter) return false;
        if (ratingFilter !== 'all' && review.rating !== Number(ratingFilter)) return false;
        return true;
      }),
    [reviews, listingFilter, ratingFilter],
  );

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Avis clients</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Consultez les retours de vos clients et suivez l'évolution de votre réputation.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button asChild variant="outline">
            <Link to="/pro/stats">Voir les statistiques</Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger les avis.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      {reviews.length === 0 ? (
        <EmptyState
          title="Aucun avis pour le moment"
          description="Les avis apparaissent après la première expérience client sur vos annonces."
          icon={MessageSquareQuote}
          action={
            <Button asChild variant="outline">
              <Link to="/pro/listings">Voir mes annonces</Link>
            </Button>
          }
        />
      ) : (
        <>
          <Card className="border-border shadow-card">
            <CardContent className="grid gap-6 p-5 md:grid-cols-[200px_1fr]">
              <div className="flex flex-col items-center justify-center gap-1 border-b border-border pb-4 text-center md:border-b-0 md:border-r md:pb-0 md:pr-6">
                <p className="tabular text-4xl font-bold leading-none">{average.toFixed(1)}</p>
                <Stars value={average} className="mt-1" />
                <p className="mt-1 text-xs text-muted-foreground">
                  {reviews.length} avis au total
                </p>
              </div>
              <div className="min-w-0 space-y-2">
                {distribution.map((row) => (
                  <div key={row.rating} className="flex items-center gap-3">
                    <span className="flex w-10 shrink-0 items-center gap-1 text-xs text-muted-foreground">
                      {row.rating}
                      <Star className="h-3 w-3" />
                    </span>
                    <Progress value={row.percent} className="h-2 flex-1" />
                    <span className="tabular w-10 shrink-0 text-right text-xs text-muted-foreground">{row.count}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-2 md:flex-row">
              <Select value={listingFilter} onValueChange={setListingFilter}>
                <SelectTrigger className="w-full md:w-64">
                  <SelectValue placeholder="Toutes les annonces" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les annonces</SelectItem>
                  {listings.map((listing) => (
                    <SelectItem key={listing.id} value={listing.id}>
                      {listing.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={ratingFilter} onValueChange={setRatingFilter}>
                <SelectTrigger className="w-full md:w-44">
                  <SelectValue placeholder="Toutes les notes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les notes</SelectItem>
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <SelectItem key={rating} value={String(rating)}>
                      {rating} étoile{rating > 1 ? 's' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              {filtered.length} avis affiché{filtered.length > 1 ? 's' : ''}
            </p>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="Aucun avis ne correspond à ces filtres"
              description="Modifiez l'annonce ou la note sélectionnée pour voir d'autres avis."
              icon={Star}
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setListingFilter('all');
                    setRatingFilter('all');
                  }}
                >
                  Réinitialiser les filtres
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((review) => (
                <Card key={review.id} className="min-w-0 border-border shadow-card">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="truncate text-sm">{review.author_name}</CardTitle>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {review.listing_title ?? 'Annonce supprimée'} · {formatDate(review.created_at)}
                        </p>
                      </div>
                      <Stars value={review.rating} className="shrink-0" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-pretty text-muted-foreground">
                      {review.comment?.trim() ? review.comment : 'Aucun commentaire laissé.'}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, RotateCcw, SearchX, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ListingCard } from '@/components/public/ListingCard';
import { useAuth } from '@/contexts/AuthContext';
import { ACCOUNT_TYPES, CATEGORY_LABEL, PAGE_SIZE, SORT_OPTIONS } from '@/lib/constants';
import { fetchCities, fetchDistricts, fetchFavoriteIds, searchListings, toggleFavorite } from '@/services/api';
import type { AccountType, ListingCardData, SearchFilters } from '@/types/types';

interface SearchPageProps {
  category: AccountType;
}

function toNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

interface FilterValues {
  city: string;
  district: string;
  query: string;
  min: string;
  max: string;
  rating: string;
  sort: string;
}

interface TextFilterProps {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  type?: 'text' | 'number';
  onCommit: (value: string) => void;
}

function TextFilter({ id, label, value, placeholder, type = 'text', onCommit }: TextFilterProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    const next = draft.trim();
    if (next !== value) onCommit(next);
  };

  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-1.5 block text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        inputMode={type === 'number' ? 'numeric' : undefined}
        min={type === 'number' ? 0 : undefined}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commit();
          }
        }}
        className="min-h-12 md:min-h-10"
      />
    </div>
  );
}

interface FilterFieldsProps {
  idPrefix: string;
  values: FilterValues;
  cities: { id: string; name: string }[];
  districts: { id: string; name: string }[];
  onChange: (key: keyof FilterValues, value: string) => void;
  className?: string;
}

function FilterFields({ idPrefix, values, cities, districts, onChange, className }: FilterFieldsProps) {
  return (
    <div className={className}>
      <div className="min-w-0">
        <Label htmlFor={`${idPrefix}-city`} className="mb-1.5 block text-xs font-medium text-muted-foreground">
          Ville
        </Label>
        <Select value={values.city || 'all'} onValueChange={(value) => onChange('city', value === 'all' ? '' : value)}>
          <SelectTrigger id={`${idPrefix}-city`} className="min-h-12 md:min-h-10">
            <SelectValue placeholder="Toutes les villes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les villes</SelectItem>
            {cities.map((item) => (
              <SelectItem key={item.id} value={item.name}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="min-w-0">
        <Label htmlFor={`${idPrefix}-district`} className="mb-1.5 block text-xs font-medium text-muted-foreground">
          Quartier
        </Label>
        <Select
          value={values.district || 'all'}
          onValueChange={(value) => onChange('district', value === 'all' ? '' : value)}
        >
          <SelectTrigger id={`${idPrefix}-district`} className="min-h-12 md:min-h-10" disabled={!values.city}>
            <SelectValue placeholder={values.city ? 'Tous les quartiers' : 'Choisissez une ville'} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les quartiers</SelectItem>
            {districts.map((item) => (
              <SelectItem key={item.id} value={item.name}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <TextFilter
        id={`${idPrefix}-query`}
        label="Mot-clé"
        value={values.query}
        placeholder="Nom de l’annonce"
        onCommit={(value) => onChange('query', value)}
      />

      <TextFilter
        id={`${idPrefix}-min`}
        label="Prix min."
        value={values.min}
        placeholder="0"
        type="number"
        onCommit={(value) => onChange('min', value)}
      />

      <TextFilter
        id={`${idPrefix}-max`}
        label="Prix max."
        value={values.max}
        placeholder="Sans limite"
        type="number"
        onCommit={(value) => onChange('max', value)}
      />

      <div className="min-w-0">
        <Label htmlFor={`${idPrefix}-rating`} className="mb-1.5 block text-xs font-medium text-muted-foreground">
          Note minimale
        </Label>
        <Select
          value={values.rating || 'all'}
          onValueChange={(value) => onChange('rating', value === 'all' ? '' : value)}
        >
          <SelectTrigger id={`${idPrefix}-rating`} className="min-h-12 md:min-h-10">
            <SelectValue placeholder="Toutes les notes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les notes</SelectItem>
            <SelectItem value="4">4 étoiles et plus</SelectItem>
            <SelectItem value="3">3 étoiles et plus</SelectItem>
            <SelectItem value="2">2 étoiles et plus</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="min-w-0">
        <Label htmlFor={`${idPrefix}-sort`} className="mb-1.5 block text-xs font-medium text-muted-foreground">
          Trier par
        </Label>
        <Select value={values.sort} onValueChange={(value) => onChange('sort', value)}>
          <SelectTrigger id={`${idPrefix}-sort`} className="min-h-12 md:min-h-10">
            <SelectValue placeholder="Pertinence" />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export default function SearchPage({ category }: SearchPageProps) {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sheetOpen, setSheetOpen] = useState(false);

  const city = searchParams.get('city') ?? '';
  const district = searchParams.get('district') ?? '';
  const query = searchParams.get('q') ?? '';
  const sort = searchParams.get('sort') ?? 'relevance';
  const min = searchParams.get('min') ?? '';
  const max = searchParams.get('max') ?? '';
  const rating = searchParams.get('rating') ?? '';

  const [items, setItems] = useState<ListingCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const [cities, setCities] = useState<{ id: string; name: string }[]>([]);
  const [districts, setDistricts] = useState<{ id: string; name: string }[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  const categoryMeta = ACCOUNT_TYPES.find((item) => item.value === category) ?? ACCOUNT_TYPES[0];

  const setParam = useCallback(
    (key: string, value: string) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleFilterChange = useCallback(
    (key: keyof FilterValues, value: string) => {
      const paramKey = key === 'query' ? 'q' : key;
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value) next.set(paramKey, value);
          else next.delete(paramKey);
          if (key === 'city') next.delete('district');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  const filters = useMemo<SearchFilters>(
    () => ({
      category,
      city: city || undefined,
      district: district || undefined,
      query: query || undefined,
      minPrice: toNumber(min),
      maxPrice: toNumber(max),
      minRating: toNumber(rating),
      sort: sort as SearchFilters['sort'],
    }),
    [category, city, district, query, min, max, rating, sort],
  );

  const loadFirstPage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchListings({ ...filters, limit: PAGE_SIZE, offset: 0 });
      setItems(data);
      setHasMore(data.length === PAGE_SIZE);
    } catch (loadError) {
      setItems([]);
      setHasMore(false);
      setError((loadError as Error).message || 'La recherche a échoué.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadFirstPage();
  }, [loadFirstPage]);

  useEffect(() => {
    let active = true;
    fetchCities()
      .then((rows) => {
        if (active) setCities(rows.map((row) => ({ id: row.id, name: row.name })));
      })
      .catch(() => {
        if (active) setCities([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!city) {
      setDistricts([]);
      return;
    }
    let active = true;
    fetchDistricts(city)
      .then((rows) => {
        if (active) setDistricts(rows.map((row) => ({ id: row.id, name: row.name })));
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    return () => {
      active = false;
    };
  }, [city]);

  useEffect(() => {
    if (!user) {
      setFavoriteIds([]);
      return;
    }
    let active = true;
    fetchFavoriteIds(user.id)
      .then((ids) => {
        if (active) setFavoriteIds(ids);
      })
      .catch(() => {
        if (active) setFavoriteIds([]);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleToggleFavorite = async (listing: ListingCardData) => {
    if (!user) {
      toast.error('Connectez-vous pour enregistrer vos favoris.');
      return;
    }
    const isFavorite = favoriteIds.includes(listing.id);
    setFavoriteIds((previous) =>
      isFavorite ? previous.filter((id) => id !== listing.id) : [...previous, listing.id],
    );
    try {
      await toggleFavorite(user.id, listing.id, isFavorite);
      toast.success(isFavorite ? 'Annonce retirée de vos favoris.' : 'Annonce ajoutée à vos favoris.');
    } catch (favoriteError) {
      setFavoriteIds((previous) =>
        isFavorite ? [...previous, listing.id] : previous.filter((id) => id !== listing.id),
      );
      toast.error((favoriteError as Error).message || 'La mise à jour des favoris a échoué.');
    }
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const data = await searchListings({ ...filters, limit: PAGE_SIZE, offset: items.length });
      setItems((previous) => [...previous, ...data]);
      setHasMore(data.length === PAGE_SIZE);
    } catch (loadError) {
      toast.error((loadError as Error).message || 'Le chargement des annonces a échoué.');
    } finally {
      setLoadingMore(false);
    }
  };

  const filterValues: FilterValues = { city, district, query, min, max, rating, sort };
  const hasActiveFilters = Boolean(city || district || query || min || max || rating || sort !== 'relevance');

  return (
    <div className="pb-6">
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 md:px-6 md:pt-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{CATEGORY_LABEL[category]}</p>
        <h1 className="mt-1 text-xl font-bold text-balance md:text-3xl">{categoryMeta.plural}</h1>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          Comparez les offres, consultez les avis et contactez directement les professionnels.
        </p>
      </div>

      <div className="mt-4 border-y border-border bg-card md:sticky md:top-16 md:z-30 md:bg-background/95 md:backdrop-blur md:supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto w-full max-w-7xl px-4 py-3 md:px-6">
          <div className="hidden md:block">
            <FilterFields
              idPrefix="desktop"
              values={filterValues}
              cities={cities}
              districts={districts}
              onChange={handleFilterChange}
              className="grid gap-2 md:grid-cols-4"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {loading
                  ? 'Recherche en cours…'
                  : `${items.length}${hasMore ? '+' : ''} annonce${items.length > 1 ? 's' : ''} trouvée${
                      items.length > 1 ? 's' : ''
                    }`}
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                disabled={!hasActiveFilters}
                className="gap-1.5 text-muted-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Réinitialiser
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSheetOpen(true)}
              className="min-h-12 flex-1 gap-2"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filtres
              {hasActiveFilters && <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />}
            </Button>
            <Select value={sort} onValueChange={(value) => setParam('sort', value)}>
              <SelectTrigger className="min-h-12 w-40" aria-label="Trier les résultats">
                <SelectValue placeholder="Pertinence" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="left" className="w-full max-w-sm overflow-y-auto bg-card p-0">
          <SheetHeader className="border-b border-border p-4 text-left">
            <SheetTitle>Filtres</SheetTitle>
            <SheetDescription>Affinez votre recherche pour trouver l’annonce idéale.</SheetDescription>
          </SheetHeader>
          <div className="p-4">
            <FilterFields
              idPrefix="mobile"
              values={filterValues}
              cities={cities}
              districts={districts}
              onChange={handleFilterChange}
              className="grid gap-3"
            />
            <div className="mt-4 flex gap-2">
              <Button type="button" variant="outline" onClick={resetFilters} className="min-h-12 flex-1">
                Réinitialiser
              </Button>
              <Button type="button" onClick={() => setSheetOpen(false)} className="min-h-12 flex-1">
                Voir les résultats
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <div className="mx-auto w-full max-w-7xl px-4 pt-4 md:px-6 md:pt-6">
        <p className="text-xs text-muted-foreground md:hidden">
          {loading
            ? 'Recherche en cours…'
            : `${items.length}${hasMore ? '+' : ''} annonce${items.length > 1 ? 's' : ''} trouvée${
                items.length > 1 ? 's' : ''
              }`}
        </p>

        {loading && (
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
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
          <div className="mt-3 flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 md:flex-row md:items-center md:justify-between">
            <p className="text-sm text-pretty text-foreground">
              Impossible de charger les annonces. {error}
            </p>
            <Button variant="outline" onClick={() => void loadFirstPage()} className="shrink-0">
              Réessayer
            </Button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="mt-3">
            <EmptyState
              title="Aucune annonce ne correspond à vos filtres"
              description="Essayez d’élargir votre recherche : changez de ville, retirez le prix maximum ou la note minimale."
              icon={SearchX}
              action={
                <Button variant="outline" onClick={resetFilters} className="gap-2">
                  <RotateCcw className="h-4 w-4" />
                  Réinitialiser les filtres
                </Button>
              }
            />
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
              {items.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  isFavorite={favoriteIds.includes(listing.id)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>

            {hasMore && (
              <div className="mt-6 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="min-h-12 min-w-48 gap-2"
                >
                  {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Charger plus
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

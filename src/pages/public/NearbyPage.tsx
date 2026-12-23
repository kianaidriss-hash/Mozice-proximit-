import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ImageOff, Loader2, LocateFixed, MapPin, MapPinOff, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { fetchCities, searchListings } from '@/services/api';
import { formatCurrency, mapsEmbedUrl, primaryPrice } from '@/lib/format';
import type { ListingCardData } from '@/types/types';

type GeoStatus = 'idle' | 'locating' | 'granted' | 'denied' | 'unsupported';

interface Coordinates {
  lat: number;
  lng: number;
}

function locationLabel(listing: ListingCardData): string {
  const parts = [listing.district, listing.city].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Localisation à confirmer';
}

function ResultRow({ listing }: { listing: ListingCardData }) {
  const price = primaryPrice(listing);

  return (
    <Link
      to={`/listing/${listing.id}`}
      className="flex min-h-12 items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-card transition-shadow hover:shadow-hover"
    >
      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-md bg-muted">
        {listing.image_url ? (
          <img src={listing.image_url} alt={listing.title} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ImageOff className="h-4 w-4" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{listing.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{locationLabel(listing)}</span>
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="flex items-center gap-1">
            <Star className="h-3 w-3 fill-warning text-warning" />
            <span className="font-medium text-foreground">{listing.rating_avg.toFixed(1)}</span>
            <span className="text-muted-foreground">({listing.reviews_count})</span>
          </span>
          {price.amount !== null && (
            <span className="font-semibold text-primary">
              {formatCurrency(price.amount, listing.currency)}
              <span className="font-normal text-muted-foreground"> {price.unit}</span>
            </span>
          )}
        </div>
      </div>

      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

export default function NearbyPage() {
  const [status, setStatus] = useState<GeoStatus>('idle');
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [listings, setListings] = useState<ListingCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cities, setCities] = useState<{ id: string; name: string }[]>([]);
  const [fallbackCity, setFallbackCity] = useState('');

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unsupported');
      return;
    }
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setStatus('granted');
      },
      () => {
        setCoords(null);
        setStatus('denied');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }, []);

  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchListings({ limit: 60 });
      setListings(data);
    } catch (loadError) {
      setListings([]);
      setError((loadError as Error).message || 'Le chargement des annonces a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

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

  const visibleListings = useMemo(
    () => (fallbackCity ? listings.filter((listing) => listing.city === fallbackCity) : listings),
    [listings, fallbackCity],
  );

  const mapUrl = coords
    ? mapsEmbedUrl(coords.lat, coords.lng)
    : mapsEmbedUrl(null, null, fallbackCity || 'Brazzaville, Congo');

  const showPermissionCard = status === 'denied' || status === 'unsupported';

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Autour de vous</p>
          <h1 className="mt-1 text-xl font-bold text-balance md:text-3xl">À proximité</h1>
          <p className="mt-1 max-w-2xl text-sm text-pretty text-muted-foreground">
            Découvrez les hôtels, appartements, restaurants et voitures disponibles près de votre position.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Select
            value={fallbackCity || 'all'}
            onValueChange={(value) => setFallbackCity(value === 'all' ? '' : value)}
          >
            <SelectTrigger className="min-h-12 w-full md:min-h-10 md:w-56" aria-label="Choisir une ville">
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
      </div>

      {status === 'locating' && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Recherche de votre position en cours…
        </div>
      )}

      {status === 'granted' && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <LocateFixed className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 text-pretty">
            Position détectée. Les annonces sont affichées autour de vous.
          </span>
        </div>
      )}

      {showPermissionCard && (
        <Card className="mt-4 border-warning/40 bg-warning/10 shadow-none">
          <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <MapPinOff className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {status === 'unsupported' ? 'Géolocalisation indisponible' : 'Localisation refusée'}
                </p>
                <p className="mt-1 text-xs text-pretty text-muted-foreground">
                  Autorisez l’accès à votre position pour voir les annonces autour de vous, ou choisissez une ville
                  manuellement dans le sélecteur ci-dessus.
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={requestLocation} className="min-h-12 shrink-0 gap-2">
              <LocateFixed className="h-4 w-4" />
              Réessayer
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start">
        <div className="min-w-0 flex-1 md:max-h-[70vh] md:overflow-y-auto md:pr-1">
          <p className="mb-2 text-xs text-muted-foreground">
            {loading
              ? 'Chargement des annonces…'
              : `${visibleListings.length} annonce${visibleListings.length > 1 ? 's' : ''} disponible${
                  visibleListings.length > 1 ? 's' : ''
                }`}
          </p>

          {loading && (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                  <Skeleton className="h-16 w-20 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-pretty">Impossible de charger les annonces. {error}</p>
              <Button variant="outline" onClick={() => void loadListings()} className="shrink-0">
                Réessayer
              </Button>
            </div>
          )}

          {!loading && !error && visibleListings.length === 0 && (
            <EmptyState
              title="Aucune annonce à proximité"
              description={
                fallbackCity
                  ? `Aucune annonce publiée à ${fallbackCity} pour le moment. Essayez une autre ville.`
                  : 'Aucune annonce publiée pour le moment. Revenez un peu plus tard.'
              }
              icon={MapPin}
              action={
                fallbackCity ? (
                  <Button variant="outline" onClick={() => setFallbackCity('')}>
                    Voir toutes les villes
                  </Button>
                ) : undefined
              }
            />
          )}

          {!loading && !error && visibleListings.length > 0 && (
            <div className="flex flex-col gap-2">
              {visibleListings.map((listing) => (
                <ResultRow key={listing.id} listing={listing} />
              ))}
            </div>
          )}
        </div>

        <div className="w-full shrink-0 md:w-[42%]">
          <div className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
            <iframe
              title="Carte des annonces à proximité"
              src={mapUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-64 w-full md:h-[70vh]"
            />
          </div>
          <p className="mt-2 text-xs text-pretty text-muted-foreground">
            {coords
              ? 'Carte centrée sur votre position.'
              : fallbackCity
                ? `Carte centrée sur ${fallbackCity}.`
                : 'Carte centrée sur Brazzaville. Choisissez une ville pour affiner.'}
          </p>
        </div>
      </div>
    </div>
  );
}

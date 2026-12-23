import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  AlertCircle,
  BadgeCheck,
  Bath,
  BedDouble,
  Calendar,
  Car,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Gauge,
  ImageOff,
  Loader2,
  MapPin,
  Maximize2,
  MessageCircle,
  Navigation,
  Phone,
  SearchX,
  Send,
  Star,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/common/EmptyState';
import { ImageViewerModal } from '@/components/common/ImageViewerModal';
import { useAuth } from '@/contexts/AuthContext';
import { CATEGORY_LABEL, CATEGORY_PATH } from '@/lib/constants';
import { formatCurrency, formatDate, mapsEmbedUrl, primaryPrice, whatsappLink } from '@/lib/format';
import {
  createReview,
  fetchListingDetail,
  fetchPlatformSettings,
  startConversation,
  trackListingEvent,
} from '@/services/api';
import type { Dish, ListingDetail } from '@/types/types';
import { cn } from '@/lib/utils';

const PRICE_FIELDS = [
  { key: 'price_hour', label: 'Par heure' },
  { key: 'price_day', label: 'Par jour' },
  { key: 'price_night', label: 'Par nuit' },
  { key: 'price_week', label: 'Par semaine' },
  { key: 'price_month', label: 'Par mois' },
  { key: 'price_sejour', label: 'Par séjour' },
] as const;

/**
 * Clé d’embed déjà utilisée par la carte de la page : elle sert de repli
 * lorsque les réglages de la plateforme ne fournissent pas de clé.
 */
const FALLBACK_MAPS_KEY = new URL(mapsEmbedUrl(null, null)).searchParams.get('key') ?? '';

type DirectionsError = 'denied' | 'unavailable' | 'no-coords' | 'no-key' | null;

/** Distance à vol d’oiseau entre deux points (formule de Haversine), en kilomètres. */
function haversineKm(from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  const earthRadiusKm = 6371;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLat = toRadians(to.lat - from.lat);
  const deltaLng = toRadians(to.lng - from.lng);
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(deltaLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
}

function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('flex items-center gap-0.5', className)} aria-label={`Note ${value.toFixed(1)} sur 5`}>
      {[1, 2, 3, 4, 5].map((index) => (
        <Star
          key={index}
          className={cn(
            'h-3.5 w-3.5',
            index <= Math.round(value) ? 'fill-warning text-warning' : 'text-muted-foreground/40',
          )}
        />
      ))}
    </span>
  );
}

function RatingInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Votre note">
      {[1, 2, 3, 4, 5].map((index) => (
        <button
          key={index}
          type="button"
          onClick={() => onChange(index)}
          aria-label={`${index} étoile${index > 1 ? 's' : ''}`}
          aria-pressed={value === index}
          className="flex h-11 w-11 items-center justify-center rounded-md transition-colors hover:bg-muted"
        >
          <Star className={cn('h-5 w-5', index <= value ? 'fill-warning text-warning' : 'text-muted-foreground')} />
        </button>
      ))}
    </div>
  );
}

function InfoTile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/40 p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-1 truncate text-sm font-semibold">{value}</p>
    </div>
  );
}

function TextRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-border bg-card p-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-sm text-pretty">{value}</p>
      </div>
    </div>
  );
}

function ChipList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Badge key={item} variant="secondary" className="rounded-md px-2.5 py-1 text-xs font-normal">
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function MenuBlock({ dishes, currency }: { dishes: Dish[]; currency: string }) {
  const groups = useMemo(() => {
    const map = new Map<string, Dish[]>();
    dishes.forEach((dish) => {
      const key = dish.category?.trim() || 'Autres';
      const list = map.get(key) ?? [];
      list.push(dish);
      map.set(key, list);
    });
    return Array.from(map.entries());
  }, [dishes]);

  if (dishes.length === 0) {
    return <p className="text-sm text-muted-foreground">Le menu n’est pas encore renseigné par l’établissement.</p>;
  }

  return (
    <div className="space-y-5">
      {groups.map(([category, items]) => (
        <div key={category}>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{category}</h4>
          <ul className="mt-2 divide-y divide-border">
            {items.map((dish) => (
              <li key={dish.id} className="flex items-start gap-3 py-3">
                {dish.image_url && (
                  <img
                    src={dish.image_url}
                    alt={dish.name}
                    loading="lazy"
                    className="h-14 w-14 shrink-0 rounded-md object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{dish.name}</p>
                  {dish.description && (
                    <p className="mt-0.5 text-xs text-pretty text-muted-foreground">{dish.description}</p>
                  )}
                </div>
                <span className="shrink-0 text-sm font-semibold text-primary">
                  {formatCurrency(dish.price, currency)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function StayBlock({ listing }: { listing: ListingDetail }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <InfoTile icon={BedDouble} label="Chambres" value={listing.bedrooms ? String(listing.bedrooms) : '—'} />
        <InfoTile icon={Bath} label="Salles de bain" value={listing.bathrooms ? String(listing.bathrooms) : '—'} />
      </div>
      {listing.conditions && <TextRow icon={FileText} label="Conditions" value={listing.conditions} />}
      {listing.opening_hours && <TextRow icon={Clock} label="Horaires d’ouverture" value={listing.opening_hours} />}
    </div>
  );
}

function CarBlock({ listing }: { listing: ListingDetail }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <InfoTile icon={Car} label="Marque" value={listing.vehicle_brand ?? '—'} />
        <InfoTile icon={Car} label="Modèle" value={listing.vehicle_model ?? '—'} />
        <InfoTile icon={Calendar} label="Année" value={listing.vehicle_year ? String(listing.vehicle_year) : '—'} />
        <InfoTile icon={Users} label="Places" value={listing.seats ? String(listing.seats) : '—'} />
        <InfoTile icon={Gauge} label="Transmission" value={listing.transmission ?? '—'} />
        <InfoTile icon={UserCheck} label="Avec chauffeur" value={listing.with_driver ? 'Oui' : 'Non'} />
      </div>
      {listing.conditions && <TextRow icon={FileText} label="Conditions de location" value={listing.conditions} />}
    </div>
  );
}

function PriceGrid({ listing }: { listing: ListingDetail }) {
  const rows = PRICE_FIELDS.filter((field) => listing[field.key] !== null && listing[field.key] !== undefined);
  if (rows.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-semibold">Tarifs</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
        {rows.map((field) => (
          <div key={field.key} className="rounded-md border border-border bg-card p-3">
            <p className="text-xs text-muted-foreground">{field.label}</p>
            <p className="tabular mt-0.5 text-sm font-semibold">
              {formatCurrency(listing[field.key], listing.currency)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Gallery({ images, title, onOpen }: { images: string[]; title: string; onOpen: (index: number) => void }) {
  if (images.length === 0) {
    return (
      <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted text-sm text-muted-foreground">
        <ImageOff className="h-6 w-6" />
        Photos à venir
      </div>
    );
  }

  const [main, ...rest] = images;

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-lg border border-border bg-muted">
        <button
          type="button"
          onClick={() => onOpen(0)}
          onDoubleClick={() => onOpen(0)}
          className="block w-full"
          aria-label="Agrandir la photo principale"
        >
          <img
            src={main}
            alt={title}
            className="aspect-[16/10] w-full object-cover transition-transform duration-500 hover:scale-[1.01] md:aspect-[21/9]"
          />
        </button>
        <button
          type="button"
          onClick={() => onOpen(0)}
          aria-label="Afficher la photo principale en plein écran"
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-foreground/70 text-background shadow-sm backdrop-blur transition-colors hover:bg-foreground/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>
      {rest.length > 0 && (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {rest.slice(0, 4).map((url, index) => (
            <div key={url} className="relative overflow-hidden rounded-md border border-border bg-muted">
              <button
                type="button"
                onClick={() => onOpen(index + 1)}
                onDoubleClick={() => onOpen(index + 1)}
                className="block w-full"
                aria-label={`Agrandir la photo ${index + 2}`}
              >
                <img
                  src={url}
                  alt={`${title} — photo ${index + 2}`}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                />
              </button>
              <button
                type="button"
                onClick={() => onOpen(index + 1)}
                aria-label={`Afficher la photo ${index + 2} en plein écran`}
                className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-foreground/70 text-background transition-colors hover:bg-foreground/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [videoError, setVideoError] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [mapsKey, setMapsKey] = useState<string | null>(null);
  const [directionsOpen, setDirectionsOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [directionsError, setDirectionsError] = useState<DirectionsError>(null);
  const [appliedOrigin, setAppliedOrigin] = useState<string | null>(null);
  const [manualOrigin, setManualOrigin] = useState('');
  const [distanceKm, setDistanceKm] = useState<number | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!id) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const data = await fetchListingDetail(id);
        if (!data) {
          setListing(null);
          setNotFound(true);
          return;
        }
        setListing(data);
        setVideoError(false);
      } catch (loadError) {
        setError((loadError as Error).message || 'Le chargement de l’annonce a échoué.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (id) void trackListingEvent(id, 'listing_view');
  }, [id]);

  const images = useMemo(() => (listing ? listing.images.map((image) => image.url) : []), [listing]);

  const loadMapsKey = useCallback(async (): Promise<string> => {
    try {
      const settings = await fetchPlatformSettings();
      const raw = settings.maps_api_key;
      const configured = typeof raw === 'string' ? raw.trim() : '';
      const key = configured || FALLBACK_MAPS_KEY;
      setMapsKey(key);
      return key;
    } catch {
      setMapsKey(FALLBACK_MAPS_KEY);
      return FALLBACK_MAPS_KEY;
    }
  }, []);

  useEffect(() => {
    void loadMapsKey();
  }, [loadMapsKey]);

  const directionsEmbedUrl = useMemo(() => {
    if (!listing || !mapsKey || !appliedOrigin) return null;
    const { latitude, longitude } = listing;
    if (latitude === null || longitude === null) return null;
    return `https://www.google.com/maps/embed/v1/directions?key=${mapsKey}&origin=${encodeURIComponent(appliedOrigin)}&destination=${latitude},${longitude}&mode=driving&language=fr&region=cn`;
  }, [listing, mapsKey, appliedOrigin]);

  const externalDirectionsUrl = useMemo(() => {
    if (!listing || !appliedOrigin) return null;
    const { latitude, longitude } = listing;
    if (latitude === null || longitude === null) return null;
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(appliedOrigin)}&destination=${latitude},${longitude}&travelmode=driving`;
  }, [listing, appliedOrigin]);

  const handleDirections = async () => {
    if (!listing) return;
    setDirectionsOpen(true);
    setDirectionsError(null);
    setAppliedOrigin(null);
    setDistanceKm(null);
    setManualOrigin('');

    const destinationLat = listing.latitude;
    const destinationLng = listing.longitude;
    if (destinationLat === null || destinationLng === null) {
      setDirectionsError('no-coords');
      return;
    }

    setLocating(true);
    const key = mapsKey ?? (await loadMapsKey());
    if (!key) {
      setLocating(false);
      setDirectionsError('no-key');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocating(false);
      setDirectionsError('unavailable');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setAppliedOrigin(`${latitude},${longitude}`);
        setDistanceKm(haversineKm({ lat: latitude, lng: longitude }, { lat: destinationLat, lng: destinationLng }));
        setLocating(false);
      },
      (geoError) => {
        setLocating(false);
        setDirectionsError(geoError.code === geoError.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleManualOrigin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = manualOrigin.trim();
    if (!value) return;
    setAppliedOrigin(value);
    setDirectionsError(null);
    setDistanceKm(null);
  };

  const clientName = useMemo(() => {
    const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();
    return fullName || user?.email || 'Client Mozice';
  }, [profile, user]);

  const handleSendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !listing || !message.trim()) return;
    setSending(true);
    try {
      await startConversation({
        listingId: listing.id,
        businessId: listing.business_id,
        ownerId: listing.owner_id,
        clientId: user.id,
        clientName,
        clientEmail: user.email ?? undefined,
        clientPhone: profile?.phone ?? undefined,
        firstMessage: message.trim(),
      });
      setMessage('');
      toast.success('Votre message a été envoyé au professionnel.');
    } catch (sendError) {
      toast.error((sendError as Error).message || 'L’envoi du message a échoué.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmitReview = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !listing) return;
    setSubmittingReview(true);
    try {
      await createReview({
        listingId: listing.id,
        authorId: user.id,
        authorName: clientName,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewComment('');
      setReviewRating(5);
      toast.success('Merci, votre avis a été publié.');
      await load(true);
    } catch (reviewError) {
      toast.error((reviewError as Error).message || 'La publication de votre avis a échoué.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="mt-4 h-8 w-3/4" />
        <Skeleton className="mt-2 h-4 w-1/2" />
        <Skeleton className="mt-5 aspect-[16/10] w-full rounded-lg md:aspect-[21/9]" />
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-3 md:col-span-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-10/12" />
            <Skeleton className="h-32 w-full rounded-lg" />
          </div>
          <Skeleton className="h-72 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 md:px-6 md:py-20">
        <EmptyState
          title="Annonce introuvable"
          description="Cette annonce n’existe plus ou n’est pas encore publiée."
          icon={SearchX}
          action={
            <Button asChild>
              <Link to="/">Retour à l’accueil</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 md:px-6 md:py-20">
        <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-pretty">
            Impossible de charger cette annonce. {error ?? 'Veuillez réessayer.'}
          </p>
          <Button variant="outline" onClick={() => void load()} className="shrink-0">
            Réessayer
          </Button>
        </div>
      </div>
    );
  }

  const price = primaryPrice(listing);
  const phone = listing.phone ?? listing.business?.phone ?? null;
  const whatsapp = listing.whatsapp ?? listing.business?.whatsapp ?? null;
  const locationText =
    [listing.district, listing.city].filter(Boolean).join(', ') || 'Localisation à confirmer';
  const addressText =
    listing.address ??
    ([listing.street, listing.district, listing.city].filter(Boolean).join(', ') || 'Adresse communiquée sur demande');
  const mapQuery =
    [listing.address, listing.district, listing.city].filter(Boolean).join(', ') || listing.title;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
      <nav aria-label="Fil d’Ariane" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Accueil
        </Link>
        <ChevronRight className="h-3 w-3 shrink-0" />
        <Link to={CATEGORY_PATH[listing.category]} className="hover:text-foreground">
          {CATEGORY_LABEL[listing.category]}
        </Link>
        <ChevronRight className="h-3 w-3 shrink-0" />
        <span className="min-w-0 truncate text-foreground">{listing.title}</span>
      </nav>

      <div className="mt-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold text-balance md:text-3xl">{listing.title}</h1>
          {listing.is_verified && (
            <Badge className="shrink-0 gap-1 bg-primary/10 text-primary">
              <BadgeCheck className="h-3.5 w-3.5" />
              Vérifié
            </Badge>
          )}
          {listing.is_sponsored && (
            <Badge variant="secondary" className="shrink-0">
              Sponsorisé
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-warning text-warning" />
            <span className="font-semibold text-foreground">{listing.rating_avg.toFixed(1)}</span>
            <span>({listing.reviews_count} avis)</span>
          </span>
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="truncate">{locationText}</span>
          </span>
          <span className="flex items-center gap-1">
            <Eye className="h-4 w-4" />
            {listing.views_count} vues
          </span>
          {price.amount !== null && (
            <span className="font-semibold text-primary">
              {formatCurrency(price.amount, listing.currency)}
              <span className="font-normal text-muted-foreground"> {price.unit}</span>
            </span>
          )}
        </div>
      </div>

      <div className="mt-4">
        <Gallery
          images={images}
          title={listing.title}
          onOpen={(index) => {
            setViewerIndex(index);
            setViewerOpen(true);
          }}
        />
      </div>

      {listing.video_url && (
        <section className="mt-6 rounded-lg border border-border bg-card p-4 shadow-card md:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Video className="h-5 w-5 shrink-0 text-primary" />
            Vidéo de présentation
          </h2>
          <div className="mt-3 overflow-hidden rounded-lg border border-border bg-muted shadow-sm">
            {videoError ? (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                <AlertCircle className="h-6 w-6" />
                Vidéo indisponible
              </div>
            ) : (
              <video
                controls
                playsInline
                preload="metadata"
                poster={listing.video_thumbnail_url ?? undefined}
                onError={() => setVideoError(true)}
                className="aspect-video w-full object-cover"
              >
                <source src={listing.video_url} />
                Votre navigateur ne prend pas en charge la lecture vidéo.
              </video>
            )}
          </div>
        </section>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="min-w-0 space-y-6 md:col-span-2">
          <section className="rounded-lg border border-border bg-card p-4 shadow-card md:p-6">
            <h2 className="text-lg font-bold">Description</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-pretty text-muted-foreground">
              {listing.description?.trim() || 'Le professionnel n’a pas encore ajouté de description.'}
            </p>

            <div className="mt-5 space-y-4">
              <ChipList title="Équipements" items={listing.amenities ?? []} />
              <ChipList title="Services" items={listing.services ?? []} />
            </div>
          </section>

          <section className="rounded-lg border border-border bg-card p-4 shadow-card md:p-6">
            <h2 className="text-lg font-bold">
              {listing.category === 'restaurant'
                ? 'Le menu'
                : listing.category === 'car_rental'
                  ? 'Le véhicule'
                  : 'L’hébergement'}
            </h2>
            <div className="mt-3">
              {listing.category === 'restaurant' ? (
                <MenuBlock dishes={listing.dishes} currency={listing.currency} />
              ) : listing.category === 'car_rental' ? (
                <CarBlock listing={listing} />
              ) : (
                <StayBlock listing={listing} />
              )}
            </div>
            <Separator className="my-5" />
            <PriceGrid listing={listing} />
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
            <div className="p-4 md:p-6">
              <h2 className="text-lg font-bold">Localisation</h2>
              <p className="mt-1 flex items-start gap-1.5 text-sm text-pretty text-muted-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0">{addressText}</span>
              </p>
            </div>
            <iframe
              title={`Carte — ${listing.title}`}
              src={mapsEmbedUrl(listing.latitude, listing.longitude, mapQuery)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-64 w-full border-t border-border md:h-80"
            />
          </section>

          <section className="rounded-lg border border-border bg-card p-4 shadow-card md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Avis clients</h2>
              <div className="flex items-center gap-2">
                <Stars value={listing.rating_avg} />
                <span className="text-sm font-semibold">{listing.rating_avg.toFixed(1)}</span>
                <span className="text-xs text-muted-foreground">({listing.reviews_count} avis)</span>
              </div>
            </div>

            {listing.reviews.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Aucun avis pour le moment. Soyez le premier à partager votre expérience.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {listing.reviews.map((review) => (
                  <li key={review.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-semibold">{review.author_name}</p>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatDate(review.created_at)}</span>
                    </div>
                    <Stars value={review.rating} className="mt-1" />
                    {review.comment && (
                      <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{review.comment}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <Separator className="my-4" />

            {user ? (
              <form onSubmit={handleSubmitReview} className="space-y-3">
                <h3 className="text-sm font-semibold">Laisser un avis</h3>
                <div>
                  <Label className="mb-1 block text-xs text-muted-foreground">Votre note</Label>
                  <RatingInput value={reviewRating} onChange={setReviewRating} />
                </div>
                <div>
                  <Label htmlFor="review-comment" className="mb-1 block text-xs text-muted-foreground">
                    Votre commentaire
                  </Label>
                  <Textarea
                    id="review-comment"
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value)}
                    rows={3}
                    placeholder="Partagez votre expérience…"
                    className="resize-none"
                  />
                </div>
                <Button type="submit" disabled={submittingReview} className="min-h-12 gap-2">
                  {submittingReview ? <Loader2 className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />}
                  Publier mon avis
                </Button>
              </form>
            ) : (
              <div className="flex flex-col items-start gap-2">
                <p className="text-sm text-muted-foreground">Connectez-vous pour laisser un avis sur cette annonce.</p>
                <Button asChild variant="outline" className="min-h-12">
                  <Link to="/login">Se connecter</Link>
                </Button>
              </div>
            )}
          </section>
        </div>

        <aside className="min-w-0 md:col-span-1">
          <div className="space-y-4 md:sticky md:top-20">
            <Card className="border-border bg-card shadow-card">
              <CardContent className="p-4 md:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">À partir de</p>
                    <p className="text-xl font-bold text-primary md:text-2xl">
                      {price.amount !== null ? formatCurrency(price.amount, listing.currency) : 'Prix sur demande'}
                      {price.amount !== null && (
                        <span className="text-xs font-normal text-muted-foreground"> {price.unit}</span>
                      )}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {CATEGORY_LABEL[listing.category]}
                  </Badge>
                </div>

                <div className="mt-4 space-y-2">
                  {phone && (
                    <Button asChild className="min-h-12 w-full gap-2">
                      <a href={`tel:${phone}`} onClick={() => void trackListingEvent(listing.id, 'phone_click')}>
                        <Phone className="h-4 w-4" />
                        Appeler
                      </a>
                    </Button>
                  )}
                  {whatsapp && (
                    <Button asChild variant="outline" className="min-h-12 w-full gap-2">
                      <a
                        href={whatsappLink(whatsapp, `Bonjour, je suis intéressé par « ${listing.title} » sur Mozice.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => void trackListingEvent(listing.id, 'whatsapp_click')}
                      >
                        <MessageCircle className="h-4 w-4" />
                        WhatsApp
                      </a>
                    </Button>
                  )}
                  {!phone && !whatsapp && (
                    <p className="rounded-md bg-muted px-3 py-2 text-xs text-pretty text-muted-foreground">
                      Ce professionnel n’a pas publié de numéro. Utilisez la messagerie ci-dessous.
                    </p>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleDirections()}
                    disabled={locating}
                    className="min-h-12 w-full gap-2 border-primary/40 text-primary hover:bg-primary/10 hover:text-primary"
                  >
                    {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                    Itinéraire
                  </Button>
                </div>

                <div className="mt-4 flex items-start gap-2 rounded-md bg-muted/60 p-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 text-xs">
                    <p className="truncate font-medium text-foreground">
                      {listing.business?.name ?? 'Professionnel Mozice'}
                    </p>
                    <p className="mt-0.5 text-pretty text-muted-foreground">{addressText}</p>
                  </div>
                </div>

                <Separator className="my-4" />

                {user ? (
                  <form onSubmit={handleSendMessage} className="space-y-2">
                    <Label htmlFor="contact-message" className="text-xs text-muted-foreground">
                      Votre message
                    </Label>
                    <Textarea
                      id="contact-message"
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      rows={3}
                      placeholder="Bonjour, je souhaite connaître les disponibilités…"
                      className="resize-none"
                    />
                    <Button
                      type="submit"
                      disabled={sending || !message.trim()}
                      className="min-h-12 w-full gap-2"
                    >
                      {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      Envoyer un message
                    </Button>
                  </form>
                ) : (
                  <Button asChild className="min-h-12 w-full">
                    <Link to="/login">Connectez-vous pour envoyer un message</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </aside>
      </div>

      <ImageViewerModal
        images={images.map((url, index) => ({ url, alt: `${listing.title} — photo ${index + 1}` }))}
        index={viewerIndex}
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        onIndexChange={setViewerIndex}
      />

      <Dialog open={directionsOpen} onOpenChange={setDirectionsOpen}>
        <DialogContent
          className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto border-border bg-card p-0"
          aria-describedby={undefined}
        >
          <div className="space-y-3 p-4 md:p-5">
            <DialogTitle className="pr-8 text-base font-bold md:text-lg">
              Itinéraire vers {listing.title}
            </DialogTitle>

            {directionsError === 'no-coords' && (
              <p className="rounded-md border border-border bg-muted/60 p-3 text-sm text-pretty text-muted-foreground">
                Cet établissement n’a pas renseigné sa position exacte.
              </p>
            )}

            {directionsError === 'no-key' && (
              <p className="rounded-md border border-border bg-muted/60 p-3 text-sm text-pretty text-muted-foreground">
                L’itinéraire est momentanément indisponible. Réessayez plus tard.
              </p>
            )}

            {(directionsError === 'denied' || directionsError === 'unavailable') && (
              <div className="space-y-2">
                <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-pretty">
                  {directionsError === 'denied'
                    ? 'Localisation refusée. Autorisez l’accès à votre position ou saisissez votre point de départ.'
                    : 'Votre position est indisponible. Saisissez votre point de départ pour calculer l’itinéraire.'}
                </p>
                <form onSubmit={handleManualOrigin} className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={manualOrigin}
                    onChange={(event) => setManualOrigin(event.target.value)}
                    placeholder="Votre point de départ (ex. Aéroport de Maya-Maya)"
                    aria-label="Adresse de départ"
                    className="min-h-11"
                  />
                  <Button type="submit" disabled={!manualOrigin.trim()} className="min-h-11 shrink-0 gap-2">
                    <Navigation className="h-4 w-4" />
                    Calculer
                  </Button>
                </form>
              </div>
            )}

            {locating && (
              <div className="flex items-center gap-2 rounded-md bg-muted/60 p-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Localisation en cours…
              </div>
            )}

            {directionsEmbedUrl && (
              <div className="overflow-hidden rounded-lg border border-border">
                <iframe
                  title={`Itinéraire vers ${listing.title}`}
                  src={directionsEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-[60vh] w-full md:h-[70vh]"
                />
              </div>
            )}

            {distanceKm !== null && (
              <p className="text-sm text-muted-foreground">
                Distance à vol d’oiseau :{' '}
                <span className="font-semibold text-foreground">{formatDistance(distanceKm)}</span>
              </p>
            )}

            {externalDirectionsUrl && (
              <a
                href={externalDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                <ExternalLink className="h-4 w-4" />
                Ouvrir dans Google Maps
              </a>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

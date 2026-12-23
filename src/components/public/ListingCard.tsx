import { Link } from 'react-router-dom';
import { BadgeCheck, Heart, MapPin, Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, primaryPrice } from '@/lib/format';
import { CATEGORY_LABEL } from '@/lib/constants';
import type { ListingCardData } from '@/types/types';
import { cn } from '@/lib/utils';

interface ListingCardProps {
  listing: ListingCardData;
  isFavorite?: boolean;
  onToggleFavorite?: (listing: ListingCardData) => void;
  className?: string;
}

export function ListingCard({ listing, isFavorite, onToggleFavorite, className }: ListingCardProps) {
  const price = primaryPrice(listing);
  const meta =
    listing.category === 'car_rental'
      ? [listing.vehicle_brand, listing.vehicle_model, listing.vehicle_year].filter(Boolean).join(' ')
      : listing.category === 'apartment'
        ? [listing.bedrooms ? `${listing.bedrooms} ch.` : null, listing.bathrooms ? `${listing.bathrooms} sdb` : null]
            .filter(Boolean)
            .join(' · ')
        : listing.category === 'restaurant'
          ? listing.seats
            ? `${listing.seats} couverts`
            : 'Menu disponible'
          : listing.bedrooms
            ? `${listing.bedrooms} chambre(s)`
            : 'Chambre';

  return (
    <article
      className={cn(
        'card-rule group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card shadow-card transition-shadow hover:shadow-hover',
        className,
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        <Link to={`/listing/${listing.id}`} className="block h-full w-full">
          {listing.image_url ? (
            <img
              src={listing.image_url}
              alt={listing.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
              Photo à venir
            </div>
          )}
        </Link>
        <Badge className="absolute left-2 top-2 rounded-md bg-card/95 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
          {CATEGORY_LABEL[listing.category]}
        </Badge>
        {price.amount !== null && (
          <span className="absolute right-2 top-2 rounded-md bg-primary px-2 py-1 text-[11px] font-semibold text-primary-foreground shadow-sm">
            {formatCurrency(price.amount, listing.currency)}
            <span className="font-normal opacity-80"> {price.unit}</span>
          </span>
        )}
        {onToggleFavorite && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            onClick={() => onToggleFavorite(listing)}
            className="absolute bottom-2 right-2 h-9 w-9 rounded-full bg-card/90 text-foreground shadow-sm backdrop-blur hover:bg-card"
          >
            <Heart className={cn('h-4 w-4', isFavorite && 'fill-destructive text-destructive')} />
          </Button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-start gap-1.5">
          <Link to={`/listing/${listing.id}`} className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-balance hover:text-primary">
              {listing.title}
            </h3>
          </Link>
          {listing.is_verified && <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-label="Vérifié" />}
        </div>

        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Star className="h-3.5 w-3.5 fill-warning text-warning" />
          <span className="font-medium text-foreground">{listing.rating_avg.toFixed(1)}</span>
          <span>({listing.reviews_count} avis)</span>
        </div>

        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {[listing.district, listing.city].filter(Boolean).join(', ') || 'Localisation à confirmer'}
          </span>
        </div>

        <p className="truncate text-xs text-muted-foreground">{meta || listing.business_name || '—'}</p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2.5">
          <span className="truncate text-xs text-muted-foreground">{listing.business_name ?? 'Mozice'}</span>
          <Button asChild size="sm" variant="secondary" className="shrink-0">
            <Link to={`/listing/${listing.id}`}>Détails</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

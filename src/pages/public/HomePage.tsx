import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  Building2,
  Car,
  Film,
  Home,
  LocateFixed,
  MapPin,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ListingCard } from '@/components/public/ListingCard';
import { Soft3DIcon, type SoftIconTone } from '@/components/common/Soft3DIcon';
import { ACCOUNT_TYPES } from '@/lib/constants';
import { fetchCategoryCounts, fetchCities, fetchDistricts, fetchHomeSections } from '@/services/api';
import type { AccountType, ListingCardData } from '@/types/types';

const HERO_IMAGE =
  'https://miaoda-site-img.s3cdn.medo.dev/images/KLing_5a216480-eed2-47b2-8faa-12769eace79e.jpg';

const CATEGORY_ICONS: Record<AccountType, LucideIcon> = {
  hotel: Building2,
  apartment: Home,
  restaurant: UtensilsCrossed,
  car_rental: Car,
};

const CATEGORY_TONES: Record<AccountType, SoftIconTone> = {
  hotel: 'primary',
  apartment: 'sky',
  restaurant: 'amber',
  car_rental: 'violet',
};

interface HomeSections {
  sponsored: ListingCardData[];
  recent: ListingCardData[];
  topRated: ListingCardData[];
  verified: ListingCardData[];
}

interface ListingSectionProps {
  title: string;
  description: string;
  listings: ListingCardData[];
  viewAllHref: string;
  icon: LucideIcon;
  tone?: SoftIconTone;
}

function ListingSection({ title, description, listings, viewAllHref, icon, tone = 'primary' }: ListingSectionProps) {
  if (listings.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-10 md:px-6 md:pt-14">
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Soft3DIcon icon={icon} tone={tone} size="md" />
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-balance md:text-2xl">
              <span className="truncate">{title}</span>
            </h2>
            <p className="mt-1 text-xs text-pretty text-muted-foreground md:text-sm">{description}</p>
          </div>
        </div>
        <Button asChild variant="ghost" size="sm" className="shrink-0 gap-1 text-primary">
          <Link to={viewAllHref}>
            Tout voir
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
        {listings.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </div>
    </section>
  );
}

function HomeSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-10 md:px-6 md:pt-14">
      <Skeleton className="h-6 w-48" />
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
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
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const [sections, setSections] = useState<HomeSections | null>(null);
  const [counts, setCounts] = useState<Record<AccountType, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cities, setCities] = useState<{ id: string; name: string }[]>([]);
  const [districts, setDistricts] = useState<{ id: string; name: string }[]>([]);
  const [category, setCategory] = useState<AccountType>('hotel');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [keyword, setKeyword] = useState('');
  const [locating, setLocating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [home, categoryCounts] = await Promise.all([fetchHomeSections(), fetchCategoryCounts()]);
      setSections(home);
      setCounts(categoryCounts);
    } catch (loadError) {
      setError((loadError as Error).message || 'Le chargement des annonces a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = ACCOUNT_TYPES.find((item) => item.value === category) ?? ACCOUNT_TYPES[0];
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (district) params.set('district', district);
    if (keyword.trim()) params.set('q', keyword.trim());
    const queryString = params.toString();
    navigate(queryString ? `${target.path}?${queryString}` : target.path);
  };

  const handleLocate = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('La géolocalisation n’est pas disponible sur cet appareil. Saisissez votre ville manuellement.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocating(false);
        navigate('/nearby');
      },
      () => {
        setLocating(false);
        toast.error('Localisation refusée. Saisissez votre ville manuellement pour lancer la recherche.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (!touchStart.current) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - touchStart.current.x;
    const deltaY = touch.clientY - touchStart.current.y;
    touchStart.current = null;
    if (deltaX < -80 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      navigate('/videos');
    }
  };

  return (
    <div className="pb-4" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <section className="hero-mesh ink-panel relative overflow-hidden">
        <div className="absolute inset-0" aria-hidden="true">
          <img
            src={HERO_IMAGE}
            alt=""
            className="h-full w-full object-cover object-center"
            loading="eager"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-sidebar/95 via-sidebar/80 to-sidebar/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-sidebar/95 via-sidebar/20 to-sidebar/40" />
        </div>
        <div className="grid-lines absolute inset-0 opacity-25" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-7xl px-4 pb-28 pt-10 md:px-6 md:pb-36 md:pt-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-sidebar-foreground/20 bg-sidebar-foreground/10 px-3 py-1 text-xs font-medium text-sidebar-foreground/90">
              <Sparkles className="h-3.5 w-3.5" />
              La marketplace multi-services
            </span>
            <h1 className="mt-4 text-xl font-extrabold leading-tight text-balance md:text-5xl">
              Trouvez et réservez tout au même endroit.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-pretty text-sidebar-foreground/75 md:text-base">
              Hôtels, appartements, restaurants et location de voitures à portée de clic.
            </p>
          </div>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-20 w-full max-w-7xl px-4 md:-mt-24 md:px-6">
        <form
          onSubmit={handleSearch}
          className="rounded-lg border border-border bg-card p-4 shadow-hover md:p-6"
          aria-label="Recherche d’annonces"
        >
          <Tabs value={category} onValueChange={(value) => setCategory(value as AccountType)}>
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 bg-muted p-1 md:grid-cols-4">
              {ACCOUNT_TYPES.map((item) => {
                const Icon = CATEGORY_ICONS[item.value];
                return (
                  <TabsTrigger
                    key={item.value}
                    value={item.value}
                    className="min-h-12 gap-2 px-2 text-xs md:min-h-10 md:text-sm"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.plural}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>

          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <div className="min-w-0">
              <Label htmlFor="home-city" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Destination
              </Label>
              <Select
                value={city || 'all'}
                onValueChange={(value) => {
                  setCity(value === 'all' ? '' : value);
                  setDistrict('');
                }}
              >
                <SelectTrigger id="home-city" className="min-h-12 md:min-h-10">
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
              <Label htmlFor="home-district" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Quartier
              </Label>
              <Select value={district || 'all'} onValueChange={(value) => setDistrict(value === 'all' ? '' : value)}>
                <SelectTrigger id="home-district" className="min-h-12 md:min-h-10" disabled={!city}>
                  <SelectValue placeholder={city ? 'Tous les quartiers' : 'Choisissez une ville'} />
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

            <div className="min-w-0">
              <Label htmlFor="home-keyword" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Mot-clé
              </Label>
              <Input
                id="home-keyword"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="Hôtel, plat, voiture…"
                className="min-h-12 md:min-h-10"
              />
            </div>

            <div className="flex items-end">
              <Button type="submit" className="min-h-12 w-full gap-2 md:min-h-10">
                <Search className="h-4 w-4" />
                Rechercher
              </Button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={handleLocate}
              disabled={locating}
              className="min-h-12 gap-2 px-2 text-sm text-primary hover:bg-primary/10 md:min-h-10"
            >
              <LocateFixed className="h-4 w-4" />
              {locating ? 'Localisation en cours…' : 'Utiliser ma position'}
            </Button>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              Autour de vous, en un clic
            </span>
          </div>
        </form>
      </div>

      <section className="mx-auto w-full max-w-7xl px-4 pt-8 md:px-6 md:pt-12">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          {ACCOUNT_TYPES.map((item) => {
            const Icon = CATEGORY_ICONS[item.value];
            const count = counts?.[item.value];
            return (
              <Link
                key={item.value}
                to={item.path}
                className="card-rule group flex items-center gap-3 rounded-lg border border-border bg-card p-4 shadow-card transition-shadow hover:shadow-hover"
              >
                <Soft3DIcon icon={Icon} tone={CATEGORY_TONES[item.value]} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.plural}</span>
                  <span className="block text-xs text-muted-foreground">
                    {count === undefined
                      ? error
                        ? 'Nombre indisponible'
                        : 'Chargement…'
                      : `${count} annonce${count > 1 ? 's' : ''}`}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pt-6 md:px-6 md:pt-8">
        <Link
          to="/videos"
          className="group relative flex items-center gap-4 overflow-hidden rounded-lg border border-border bg-card p-4 shadow-card transition-shadow hover:shadow-hover md:p-5"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-transparent" aria-hidden="true" />
          <Soft3DIcon icon={Film} tone="rose" size="lg" />
          <div className="relative min-w-0 flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold md:text-base">
              Mozice Vidéos
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                Nouveau
              </span>
            </p>
            <p className="mt-1 text-xs text-pretty text-muted-foreground md:text-sm">
              Découvrez les établissements en vidéo. Glissez vers la gauche sur l’accueil pour ouvrir le flux.
            </p>
          </div>
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card transition-transform group-hover:scale-105">
            <Play className="h-5 w-5" fill="currentColor" />
          </span>
        </Link>
      </section>

      {loading && <HomeSkeleton />}

      {!loading && error && (
        <div className="mx-auto w-full max-w-7xl px-4 pt-10 md:px-6 md:pt-14">
          <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 md:flex-row md:items-center md:justify-between">
            <p className="text-sm text-pretty text-foreground">
              Impossible de charger les annonces pour le moment. {error}
            </p>
            <Button variant="outline" onClick={() => void load()} className="shrink-0">
              Réessayer
            </Button>
          </div>
        </div>
      )}

      {!loading && !error && sections && (
        <>
          <ListingSection
            title="Annonces sponsorisées"
            description="Les établissements qui mettent en avant leurs meilleures offres."
            listings={sections.sponsored}
            viewAllHref="/nearby"
            icon={Sparkles}
            tone="violet"
          />
          <ListingSection
            title="Annonces récentes"
            description="Les dernières publications de nos professionnels."
            listings={sections.recent}
            viewAllHref="/nearby"
            icon={TrendingUp}
            tone="sky"
          />
          <ListingSection
            title="Les mieux notées"
            description="Les adresses préférées des voyageurs et des clients."
            listings={sections.topRated}
            viewAllHref="/nearby"
            icon={Star}
            tone="amber"
          />
          <ListingSection
            title="Établissements vérifiés"
            description="Des professionnels dont les informations ont été contrôlées."
            listings={sections.verified}
            viewAllHref="/nearby"
            icon={ShieldCheck}
            tone="primary"
          />

          {sections.sponsored.length === 0 &&
            sections.recent.length === 0 &&
            sections.topRated.length === 0 &&
            sections.verified.length === 0 && (
              <div className="mx-auto w-full max-w-7xl px-4 pt-10 md:px-6 md:pt-14">
                <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
                  <p className="text-sm font-semibold">Aucune annonce publiée pour le moment.</p>
                  <p className="mt-1 text-xs text-pretty text-muted-foreground">
                    Les premières annonces apparaîtront ici dès leur validation.
                  </p>
                </div>
              </div>
            )}
        </>
      )}

      <section className="mx-auto w-full max-w-7xl px-4 pt-12 md:px-6 md:pt-16">
        <div className="ink-panel relative overflow-hidden rounded-lg px-5 py-8 md:px-10 md:py-12">
          <div className="grid-lines absolute inset-0 opacity-40" aria-hidden="true" />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-balance md:text-2xl">Vous êtes un professionnel ?</h2>
              <p className="mt-2 max-w-xl text-sm text-pretty text-sidebar-foreground/75">
                Publiez vos annonces et développez votre activité. Essai gratuit de 7 jours.
              </p>
            </div>
            <Button asChild size="lg" className="shrink-0 gap-2">
              <Link to="/register">
                Publier mes annonces
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

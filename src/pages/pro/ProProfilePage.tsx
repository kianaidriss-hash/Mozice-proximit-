import { useCallback, useEffect, useState } from 'react';
import { Building2, Loader2, MapPin, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ImageUploader } from '@/components/common/ImageUploader';
import { useAuth } from '@/contexts/AuthContext';
import { createBusiness, fetchCities, fetchDistricts, fetchMyBusiness, updateBusiness } from '@/services/api';
import { ACCOUNT_TYPES, CATEGORY_LABEL } from '@/lib/constants';
import type { AccountType, Business } from '@/types/types';

interface FormState {
  name: string;
  description: string;
  address: string;
  city: string;
  district: string;
  street: string;
  phone: string;
  whatsapp: string;
  latitude: string;
  longitude: string;
  openingHours: string;
  accountType: AccountType;
  logoUrl: string;
  bannerUrl: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  description: '',
  address: '',
  city: '',
  district: '',
  street: '',
  phone: '',
  whatsapp: '',
  latitude: '',
  longitude: '',
  openingHours: '',
  accountType: 'hotel',
  logoUrl: '',
  bannerUrl: '',
};

function toForm(business: Business): FormState {
  return {
    name: business.name ?? '',
    description: business.description ?? '',
    address: business.address ?? '',
    city: business.city ?? '',
    district: business.district ?? '',
    street: business.street ?? '',
    phone: business.phone ?? '',
    whatsapp: business.whatsapp ?? '',
    latitude: business.latitude === null ? '' : String(business.latitude),
    longitude: business.longitude === null ? '' : String(business.longitude),
    openingHours: business.opening_hours ?? '',
    accountType: business.account_type,
    logoUrl: business.logo_url ?? '',
    bannerUrl: business.banner_url ?? '',
  };
}

export default function ProProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [business, setBusiness] = useState<Business | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [cities, setCities] = useState<{ id: string; name: string; country: string }[]>([]);
  const [districts, setDistricts] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [biz, cityRows] = await Promise.all([fetchMyBusiness(user.id), fetchCities()]);
      setCities(Array.isArray(cityRows) ? cityRows : []);
      setBusiness(biz);
      if (biz) {
        setForm(toForm(biz));
      } else {
        setForm({
          ...EMPTY_FORM,
          accountType: profile?.account_type ?? 'hotel',
          phone: profile?.phone ?? '',
          city: profile?.city ?? '',
        });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user, profile?.account_type, profile?.phone, profile?.city]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let active = true;
    if (!form.city) {
      setDistricts([]);
      return () => {
        active = false;
      };
    }
    fetchDistricts(form.city)
      .then((rows) => {
        if (active) setDistricts(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    return () => {
      active = false;
    };
  }, [form.city]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    if (!form.name.trim()) {
      setNameError('Le nom professionnel est obligatoire.');
      return;
    }
    setNameError(null);
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        address: form.address.trim() || null,
        city: form.city || null,
        district: form.district || null,
        street: form.street.trim() || null,
        phone: form.phone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        latitude: form.latitude.trim() ? Number(form.latitude) : null,
        longitude: form.longitude.trim() ? Number(form.longitude) : null,
        opening_hours: form.openingHours.trim() || null,
        logo_url: form.logoUrl || null,
        banner_url: form.bannerUrl || null,
      };

      if (business) {
        await updateBusiness(business.id, payload);
      } else {
        const created = await createBusiness({
          ownerId: user.id,
          name: payload.name,
          accountType: form.accountType,
          city: payload.city ?? undefined,
          phone: payload.phone ?? undefined,
        });
        await updateBusiness(created.id, payload);
        setBusiness(created);
      }

      await refreshProfile();
      toast.success('Profil professionnel enregistré.');
    } catch (err) {
      toast.error(`Enregistrement impossible : ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const accountTypeLocked = Boolean(business) || Boolean(profile?.account_type);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Mon profil professionnel</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Ces informations apparaissent sur vos annonces et aident vos clients à vous contacter.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button type="submit" form="pro-profile-form" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger votre profil.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      {!business && (
        <div className="rounded-lg border border-primary/30 bg-primary/10 p-4">
          <p className="text-sm font-semibold text-balance">Votre fiche professionnelle n'existe pas encore</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">
            Remplissez le formulaire ci-dessous : la fiche sera créée automatiquement à l'enregistrement.
          </p>
        </div>
      )}

      <form id="pro-profile-form" onSubmit={handleSubmit} className="space-y-4">
        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-primary" />
              Identité de l'établissement
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label>Logo</Label>
                <ImageUploader
                  userId={user?.id ?? ''}
                  images={form.logoUrl ? [form.logoUrl] : []}
                  onChange={(images) => update('logoUrl', images[0] ?? '')}
                  max={1}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label>Bannière</Label>
                <ImageUploader
                  userId={user?.id ?? ''}
                  images={form.bannerUrl ? [form.bannerUrl] : []}
                  onChange={(images) => update('bannerUrl', images[0] ?? '')}
                  max={1}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pro-name">Nom professionnel *</Label>
              <Input
                id="pro-name"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="Ex. Hôtel Brazza Riviera"
                aria-invalid={Boolean(nameError)}
                className={nameError ? 'border-destructive' : undefined}
              />
              {nameError && <p className="text-xs text-destructive">{nameError}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="pro-description">Description</Label>
              <Textarea
                id="pro-description"
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                rows={5}
                placeholder="Présentez votre établissement, vos points forts et ce qui vous distingue."
              />
              <p className="text-[11px] text-muted-foreground">{form.description.length} caractère(s)</p>
            </div>

            <div className="space-y-2">
              <Label>Type de compte</Label>
              {accountTypeLocked ? (
                <div className="flex h-9 items-center rounded-md border border-border bg-muted px-3 text-sm text-muted-foreground">
                  {CATEGORY_LABEL[form.accountType]}
                </div>
              ) : (
                <Select value={form.accountType} onValueChange={(value) => update('accountType', value as AccountType)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choisir un type de compte" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <p className="text-[11px] text-muted-foreground">
                Le type de compte détermine les catégories d'annonces disponibles. Il ne peut plus être modifié après
                la création de la fiche.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4 text-primary" />
              Localisation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pro-address">Adresse</Label>
              <Input
                id="pro-address"
                value={form.address}
                onChange={(event) => update('address', event.target.value)}
                placeholder="Ex. 12 avenue de la Paix"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label>Ville</Label>
                <Select
                  value={form.city || 'none'}
                  onValueChange={(value) => {
                    update('city', value === 'none' ? '' : value);
                    update('district', '');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choisir une ville" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non précisée</SelectItem>
                    {cities.map((city) => (
                      <SelectItem key={city.id} value={city.name}>
                        {city.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-2">
                <Label>Quartier</Label>
                <Select
                  value={form.district || 'none'}
                  onValueChange={(value) => update('district', value === 'none' ? '' : value)}
                  disabled={!form.city || districts.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={form.city ? 'Choisir un quartier' : 'Choisissez d’abord une ville'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non précisé</SelectItem>
                    {districts.map((district) => (
                      <SelectItem key={district.id} value={district.name}>
                        {district.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pro-street">Nom de la ruelle</Label>
              <Input
                id="pro-street"
                value={form.street}
                onChange={(event) => update('street', event.target.value)}
                placeholder="Ex. ruelle des Manguiers"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pro-lat">Latitude</Label>
                <Input
                  id="pro-lat"
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={form.latitude}
                  onChange={(event) => update('latitude', event.target.value)}
                  placeholder="-4.2634"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pro-lng">Longitude</Label>
                <Input
                  id="pro-lng"
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={form.longitude}
                  onChange={(event) => update('longitude', event.target.value)}
                  placeholder="15.2429"
                />
              </div>
            </div>
            <p className="text-[11px] text-pretty text-muted-foreground">
              Les coordonnées proviennent de Google Maps : faites un clic droit sur votre établissement, puis
              « Copier les coordonnées » (latitude, longitude). Elles servent à afficher la carte sur vos annonces.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Contact et horaires</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pro-phone">Téléphone</Label>
                <Input
                  id="pro-phone"
                  value={form.phone}
                  onChange={(event) => update('phone', event.target.value)}
                  placeholder="+242 06 000 00 00"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pro-whatsapp">WhatsApp</Label>
                <Input
                  id="pro-whatsapp"
                  value={form.whatsapp}
                  onChange={(event) => update('whatsapp', event.target.value)}
                  placeholder="+242 06 000 00 00"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pro-hours">Horaires d'ouverture</Label>
              <Textarea
                id="pro-hours"
                value={form.openingHours}
                onChange={(event) => update('openingHours', event.target.value)}
                rows={3}
                placeholder="Ex. Lundi au samedi : 08h00 – 20h00 · Dimanche : 10h00 – 16h00"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
          </Button>
        </div>
      </form>
    </div>
  );
}
